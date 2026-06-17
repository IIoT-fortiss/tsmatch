#!/usr/bin/env python3
"""
Build and flash sensor firmware on IoT-LAB M3 nodes.

Workflow:
  1. Reads credentials from ~/.iotlabrc
  2. Queries the running experiment via REST API to find assigned nodes
  3. SSHes into the site frontend (grenoble.iot-lab.info)
  4. Ensures RIOT-OS is present (clones --depth 1 if needed)
  5. Creates a minimal RIOT sensor app in ~/tsmatch_firmware/
  6. Builds it for iotlab-m3
  7. Flashes all experiment nodes via iotlab-node

Output format produced by the firmware:
    Temperature: 23.50 degC
    Pressure: 1013.25 hPa
    Light: 128 lux

This matches the riot_shell parser in FeatureDetector.py.

Usage:
    python3 tools/flash_nodes.py [--exp-id ID] [--site SITE] [--ssh-key PATH]
"""

import argparse
import configparser
import json
import logging
import os
import sys
import time

import paramiko
import requests

logging.basicConfig(
    stream=sys.stdout,
    format="%(asctime)s %(levelname)-8s %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    level=logging.INFO,
)

IOTLAB_API = "https://www.iot-lab.info/api"

# ── RIOT firmware sources ─────────────────────────────────────────────────────

MAKEFILE = """\
APPLICATION = tsmatch_sensor
BOARD       = iotlab-m3

USEMODULE += lps331ap
USEMODULE += isl29020
USEMODULE += ztimer_sec

include $(RIOTBASE)/Makefile.include
"""

MAIN_C = r"""
#include <stdio.h>
#include <stdlib.h>
#include "ztimer.h"
/* lps331ap is a pseudomodule alias; actual header is lpsxxx.h in RIOT 2024+ */
#include "lpsxxx.h"
#include "lpsxxx_params.h"
#include "isl29020.h"
#include "isl29020_params.h"

static lpsxxx_t  lps;
static isl29020_t isl;

int main(void)
{
    puts("TSMatch sensor firmware v1.0");
    lpsxxx_init(&lps, &lpsxxx_params[0]);
    lpsxxx_enable(&lps);
    isl29020_init(&isl, &isl29020_params[0]);

    /* Wait for the LPS331AP to produce its first valid reading */
    ztimer_sleep(ZTIMER_SEC, 2);

    while (1) {
        int16_t  temp = 0;
        uint16_t pres = 0;
        int      lux  = 0;

        if (lpsxxx_read_temp(&lps, &temp) == 0) {
            /* lpsxxx_read_temp returns centi-degrees Celsius (°C * 100).
             * On iotlab-m3 the LPS331AP sometimes returns the raw register
             * value instead (MODULE_LPS331AP formula not applied).  Detect
             * this by range: valid centi-degree values fit in ±5000 for a
             * typical indoor environment; raw register values for 20 °C are
             * around ±10 000.  Apply the datasheet formula when outside the
             * normal centi-degree range. */
            int32_t t_cdC;
            if (temp > -5000 && temp < 8500) {
                t_cdC = (int32_t)temp;          /* already centi-degrees */
            } else {
                /* raw = (T - 42.5) * 480 → T_cC = 4250 + raw*100/480 */
                t_cdC = 4250 + ((int32_t)temp * 100 / 480);
            }
            int t_int  = (int)(t_cdC / 100);
            int t_frac = (int)(t_cdC < 0 ? -(t_cdC % 100) : (t_cdC % 100));
            printf("Temperature: %d.%02d degC\n", t_int, t_frac);
        }
        if (lpsxxx_read_pres(&lps, &pres) == 0) {
            printf("Pressure: %u hPa\n", (unsigned)pres);
        }
        lux = isl29020_read(&isl);
        if (lux >= 0) {
            printf("Light: %d lux\n", lux);
        }

        ztimer_sleep(ZTIMER_SEC, 5);
    }
    return 0;
}
"""

# ── helpers ───────────────────────────────────────────────────────────────────

def load_iotlabrc() -> tuple[str, str]:
    path = os.path.expanduser("~/.iotlabrc")
    cfg = configparser.ConfigParser()
    cfg.read(path)
    section = "iotlabrc" if cfg.has_section("iotlabrc") else "DEFAULT"
    return cfg[section].get("username", ""), cfg[section].get("password", "")


def get_experiment_nodes(username: str, password: str, exp_id: int) -> list[str]:
    """Return list of node short-ids (e.g. ['m3-1','m3-3']) for the experiment."""
    try:
        r = requests.get(
            f"{IOTLAB_API}/experiments/{exp_id}/nodes",
            auth=(username, password),
            timeout=15,
        )
        r.raise_for_status()
        items = r.json().get("items", [])
        return [addr.split(".")[0] for addr in (it.get("network_address", "") for it in items) if addr]
    except Exception as e:
        logging.error(f"Could not fetch node list: {e}")
        return []


def run_remote(ssh: paramiko.SSHClient, cmd: str, check: bool = True) -> tuple[int, str, str]:
    """Execute command via SSH; return (exit_code, stdout, stderr)."""
    logging.info(f"  $ {cmd}")
    _i, _o, _e = ssh.exec_command(cmd)
    out = _o.read().decode("utf-8", errors="replace")
    err = _e.read().decode("utf-8", errors="replace")
    code = _o.channel.recv_exit_status()
    if out.strip():
        for line in out.strip().splitlines():
            logging.info(f"    {line}")
    if err.strip():
        for line in err.strip().splitlines():
            (logging.warning if code != 0 else logging.info)(f"    STDERR: {line}")
    if check and code != 0:
        raise RuntimeError(f"Remote command failed (exit {code}): {cmd}")
    return code, out, err


def ssh_connect(site: str, username: str, ssh_key: str) -> paramiko.SSHClient:
    host = f"{site}.iot-lab.info"
    logging.info(f"Connecting to {host} as {username}…")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    connect_kwargs: dict = {
        "hostname": host,
        "username": username,
        "timeout": 30,
        "look_for_keys": True,
        "allow_agent": True,
    }
    if ssh_key:
        key_path = os.path.expanduser(ssh_key)
        if os.path.isdir(key_path):
            for name in ("id_ed25519", "id_rsa", "id_ecdsa", "id_dsa"):
                candidate = os.path.join(key_path, name)
                if os.path.isfile(candidate):
                    key_path = candidate
                    break
        if os.path.isfile(key_path):
            connect_kwargs["key_filename"] = key_path
    client.connect(**connect_kwargs)
    logging.info("SSH connected.")
    return client


def write_remote_file(ssh: paramiko.SSHClient, remote_path: str, content: str) -> None:
    sftp = ssh.open_sftp()
    with sftp.open(remote_path, "w") as f:
        f.write(content)
    sftp.close()


def ensure_riot(ssh: paramiko.SSHClient) -> str:
    """Return path to RIOT-OS on the remote, cloning if necessary."""
    code, out, _ = run_remote(ssh, "test -d ~/RIOT && echo yes || echo no", check=False)
    if "yes" in out:
        logging.info("RIOT already present at ~/RIOT")
        return "~/RIOT"
    # Check /opt
    code2, out2, _ = run_remote(ssh, "test -d /opt/RIOT && echo yes || echo no", check=False)
    if "yes" in out2:
        logging.info("RIOT found at /opt/RIOT")
        return "/opt/RIOT"
    logging.info("Cloning RIOT-OS (--depth 1)… this may take a minute.")
    run_remote(ssh,
        "git clone --depth 1 --branch 2024.01 "
        "https://github.com/RIOT-OS/RIOT.git ~/RIOT",
        check=True,
    )
    return "~/RIOT"


def build_firmware(ssh: paramiko.SSHClient, riot_base: str) -> str:
    """Create source, build, return remote path to .elf."""
    logging.info("Creating firmware source in ~/tsmatch_firmware/…")
    run_remote(ssh, "mkdir -p ~/tsmatch_firmware", check=True)

    sftp = ssh.open_sftp()
    with sftp.open("tsmatch_firmware/Makefile", "w") as f:
        f.write(MAKEFILE)
    with sftp.open("tsmatch_firmware/main.c", "w") as f:
        f.write(MAIN_C)
    sftp.close()

    logging.info("Building firmware (make -C ~/tsmatch_firmware)…")
    run_remote(
        ssh,
        # Add ARM toolchain to PATH (not in default PATH on IoT-LAB frontends)
        # Pass RIOTBASE explicitly so shell expands $HOME (~ is not expanded by make)
        "export PATH=$PATH:/opt/gcc-arm-none-eabi-9-2020-q2-update/bin && "
        "cd ~/tsmatch_firmware && make -j$(nproc) RIOTBASE=$HOME/RIOT 2>&1 | tail -30",
        check=True,
    )

    # Find the .elf
    code, out, _ = run_remote(
        ssh,
        "find ~/tsmatch_firmware/bin -name '*.elf' 2>/dev/null | head -1",
        check=False,
    )
    elf = out.strip()
    if not elf:
        raise RuntimeError("Build succeeded but no .elf found under tsmatch_firmware/bin/")
    logging.info(f"Firmware built: {elf}")
    return elf


def flash_firmware(
    ssh: paramiko.SSHClient,
    elf_path: str,
    exp_id: int,
    node_ids: list[str],
    site: str,
) -> None:
    """Flash firmware on nodes using iotlab-node."""
    if node_ids:
        # Build -l grenoble,m3,1+3+5 style list
        short_ids = "+".join(n.replace("m3-", "") for n in node_ids if n.startswith("m3-"))
        node_flag = f"-l {site},m3,{short_ids}" if short_ids else ""
    else:
        node_flag = ""

    cmd = f"iotlab-node --flash {elf_path} -i {exp_id} {node_flag}".strip()
    logging.info(f"Flashing nodes: {cmd}")
    run_remote(ssh, cmd, check=True)
    logging.info("Flash complete. Nodes are rebooting with new firmware.")


# ── main ──────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--exp-id", type=int, default=None,
                        help="Experiment ID (default: use first Running experiment)")
    parser.add_argument("--site", default="grenoble",
                        help="IoT-LAB site (default: grenoble)")
    parser.add_argument("--ssh-key",
                        default=os.path.expanduser(os.getenv("IOTLAB_SSH_KEY", "~/.ssh/id_iotlab-exp")),
                        help="SSH private key path (default: $IOTLAB_SSH_KEY or ~/.ssh/id_iotlab-exp)")
    parser.add_argument("--skip-build", metavar="ELF_PATH",
                        help="Skip build and flash this pre-built .elf instead")
    args = parser.parse_args()

    # Credentials
    username, password = load_iotlabrc()
    if not username:
        logging.error("Could not read username from ~/.iotlabrc")
        sys.exit(1)
    logging.info(f"Using IoT-LAB account: {username}")

    # Resolve experiment
    exp_id = args.exp_id
    if exp_id is None:
        try:
            r = requests.get(f"{IOTLAB_API}/experiments",
                             params={"state": "Running"},
                             auth=(username, password), timeout=15)
            r.raise_for_status()
            items = r.json().get("items", [])
            if not items:
                logging.error("No running experiments found. Start one first.")
                sys.exit(1)
            exp_id = items[0]["id"]
            logging.info(f"Found running experiment id={exp_id}")
        except Exception as e:
            logging.error(f"Could not query experiments: {e}")
            sys.exit(1)

    # Fetch nodes
    node_ids = get_experiment_nodes(username, password, exp_id)
    if node_ids:
        logging.info(f"Experiment {exp_id} nodes: {', '.join(node_ids)}")
    else:
        logging.warning("Could not fetch node list — will flash all nodes in experiment")

    # SSH
    ssh = ssh_connect(args.site, username, args.ssh_key)

    try:
        # Configure remote ~/.iotlabrc
        run_remote(ssh, f"iotlab-auth -u {username} -p {password}", check=False)

        if args.skip_build:
            elf_path = args.skip_build
            logging.info(f"Skipping build, using: {elf_path}")
        else:
            riot_base = ensure_riot(ssh)
            elf_path = build_firmware(ssh, riot_base)

        flash_firmware(ssh, elf_path, exp_id, node_ids, args.site)

    finally:
        ssh.close()


if __name__ == "__main__":
    main()
