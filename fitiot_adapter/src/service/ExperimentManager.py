"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Orchestrates the FIT IoT-LAB experiment lifecycle and wires the SerialBridge
to the ObservationPublisher.

Responsibilities:
  - Reuse a currently-running experiment if one exists (same user account).
  - Submit a new experiment when needed.
  - Wait for the experiment to reach 'Running'.
  - Start the SerialBridge once the experiment is up.
  - Reconnect the bridge if it drops.
  - Stop the experiment on request (on_demand mode) or on shutdown.
"""

import logging
import os
import threading
import time

import paramiko

from service.FITIoTClient import FITIoTClient
from service.SerialBridge import SerialBridge
from handler.ObservationPublisher import ObservationPublisher
from util.IotlabAuth import read_iotlabrc

# Seconds between watchdog checks (bridge still alive? experiment still up?)
_WATCHDOG_INTERVAL = 60
# Milliseconds of no serial data before we suspect the experiment has ended
_STALE_THRESHOLD_MS = 15 * 60 * 1000


class ExperimentManager:
    """
    Manages exactly one FIT IoT-LAB experiment at a time.
    Thread-safe via a lock; the watchdog runs in a daemon thread.
    """

    def __init__(
        self,
        fitiot_client: FITIoTClient,
        publisher: ObservationPublisher,
        site: str,
        arch: str,
        num_nodes: int,
        duration_minutes: int,
        experiment_name: str,
        streaming_mode: str,
        pinned_exp_id: int | None = None,
    ):
        self._fitiot = fitiot_client
        self._publisher = publisher
        self._site = site
        self._arch = arch
        self._num_nodes = num_nodes
        self._duration = duration_minutes
        self._exp_name = experiment_name
        self._mode = streaming_mode
        self._pinned_exp_id = pinned_exp_id

        self._exp_id: int | None = None
        self._nodes: list[dict] = []
        self._bridge: SerialBridge | None = None
        self._lock = threading.Lock()
        self._stopping = False
        self._start_ms: int = 0
        self._failed_exp_ids: set[int] = set()

    # ── public API ────────────────────────────────────────────────────────────

    def ensure_experiment_running(self):
        """
        Idempotent: ensures an experiment is running and the serial bridge is
        connected.  Safe to call from any thread.
        """
        with self._lock:
            if self._exp_id and self._bridge and self._bridge.is_running():
                return
            self._start()

    def stop_experiment(self):
        """Stop the bridge and terminate the IoT-LAB experiment."""
        with self._lock:
            self._stopping = True
            self._teardown()

    def start_watchdog(self):
        """
        Start a background daemon thread that periodically checks the bridge.
        Call once after ensure_experiment_running().
        """
        t = threading.Thread(
            target=self._watchdog_loop, name="exp-watchdog", daemon=True
        )
        t.start()

    # ── internal ──────────────────────────────────────────────────────────────

    def _start(self):
        """Must be called with self._lock held."""
        self._teardown()
        self._publisher.reset()

        # Use pinned experiment ID if configured
        just_submitted = False
        if self._pinned_exp_id is not None:
            self._exp_id = self._pinned_exp_id
            logging.info(f"[ExpManager] Using pinned experiment id={self._exp_id}")
        else:
            # Prefer a Running experiment; fall back to Waiting (avoid duplicate submissions)
            for state_list in (
                self._fitiot.get_running_experiments(),
                self._fitiot.get_waiting_experiments(),
            ):
                for exp in state_list:
                    if exp.get("name", "").startswith(self._exp_name) and exp["id"] not in self._failed_exp_ids:
                        self._exp_id = exp["id"]
                        logging.info(
                            f"[ExpManager] Reusing experiment id={self._exp_id} "
                            f"(state={exp.get('state', '?')})"
                        )
                        break
                if self._exp_id is not None:
                    break

        if self._exp_id is None:
            # Submit a fresh experiment — nodes have no firmware
            node_ids_str = os.getenv("IOTLAB_NODE_IDS", "").strip()
            node_ids = [n.strip() for n in node_ids_str.split(",") if n.strip()] if node_ids_str else None
            exp_id = self._fitiot.submit_experiment(
                name=self._exp_name,
                duration_minutes=self._duration,
                site=self._site,
                arch=self._arch,
                num_nodes=self._num_nodes,
                node_ids=node_ids,
            )
            if exp_id is None:
                logging.error("[ExpManager] Failed to submit experiment")
                return
            self._exp_id = exp_id
            just_submitted = True

        # Wait for Running state; cancel if stuck so it won't be reused next cycle
        if not self._fitiot.wait_for_running(self._exp_id):
            logging.error(
                f"[ExpManager] Experiment {self._exp_id} never reached Running — cancelling"
            )
            self._fitiot.stop_experiment(self._exp_id)
            self._failed_exp_ids.add(self._exp_id)
            self._exp_id = None
            return

        # Fetch assigned nodes
        self._nodes = self._fitiot.get_experiment_nodes(self._exp_id)
        logging.info(f"[ExpManager] Experiment {self._exp_id}: {len(self._nodes)} nodes")

        # Pre-register all nodes so DISCOVERY is published immediately (Discover page populates).
        self._publisher.pre_register_nodes(self._nodes, self._arch, self._site)

        # Proactively re-broadcast to RESPONSE_DISCOVERY_ALL so any dashboard that
        # connected and sent REQUEST_DISCOVERY_ALL before pre_register_nodes() ran
        # (and received 0 responses) can still pick up all sensors immediately.
        self._publisher.republish_all()

        # Always flash when IOTLAB_FIRMWARE_PATH is set.
        # Skipping on reuse is unsafe: the adapter may have crashed before a previous
        # flash completed, or the experiment may have been created externally.
        self._flash_firmware(self._exp_id)

        # Start serial bridge
        self._start_bridge()
        self._start_ms = int(time.time() * 1000)
        self._failed_exp_ids.clear()

    def _flash_firmware(self, exp_id: int) -> bool:
        """
        Flash IOTLAB_FIRMWARE_PATH onto all experiment nodes via SSH.
        Skipped (returns True) when IOTLAB_FIRMWARE_PATH is not set.
        """
        firmware_path = os.getenv("IOTLAB_FIRMWARE_PATH", "").strip()
        if not firmware_path:
            return True

        iotlab_user = os.getenv("IOTLAB_USER", "")
        iotlab_pass = os.getenv("IOTLAB_PASSWORD") or None
        ssh_key = os.getenv("IOTLAB_SSH_KEY") or None
        ssh_passphrase = os.getenv("IOTLAB_SSH_PASSPHRASE") or None

        if not iotlab_pass:
            rc_user, rc_pass = read_iotlabrc()
            if rc_pass:
                iotlab_pass = rc_pass
            if not iotlab_user and rc_user:
                iotlab_user = rc_user

        host = f"{self._site}.iot-lab.info"
        ssh = paramiko.SSHClient()
        ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        connect_kwargs: dict = {
            "hostname": host,
            "username": iotlab_user,
            "timeout": 30,
            "look_for_keys": True,
            "allow_agent": True,
        }
        if ssh_key:
            ssh_key = os.path.expanduser(ssh_key)
        if ssh_key and os.path.exists(ssh_key):
            connect_kwargs["key_filename"] = ssh_key
            if ssh_passphrase:
                connect_kwargs["passphrase"] = ssh_passphrase
        elif ssh_key:
            logging.error(
                f"[ExpManager] SSH key not found: {ssh_key} — "
                f"update IOTLAB_SSH_KEY in .env (currently '{os.getenv('IOTLAB_SSH_KEY', '')}'"
            )
            return False
        elif iotlab_pass:
            connect_kwargs["password"] = iotlab_pass

        try:
            logging.info(f"[ExpManager] Flashing firmware on experiment {exp_id} nodes…")
            ssh.connect(**connect_kwargs)

            if iotlab_pass:
                _si, _so, _se = ssh.exec_command(
                    f"iotlab-auth -u {iotlab_user} -p {iotlab_pass}"
                )
                _so.read()
                _se.read()
                _so.channel.recv_exit_status()

            cmd = f"iotlab-node --flash {firmware_path} -i {exp_id}"
            _si, _so, _se = ssh.exec_command(cmd)
            out = _so.read().decode("utf-8", errors="replace").strip()
            err = _se.read().decode("utf-8", errors="replace").strip()
            code = _so.channel.recv_exit_status()

            if code != 0:
                logging.error(f"[ExpManager] Firmware flash failed (rc={code}): {err or out}")
                return False

            logging.info(f"[ExpManager] Firmware flash output: {(out or err)[:200]}")
            reboot_wait = int(os.getenv("IOTLAB_FIRMWARE_REBOOT_WAIT", "60"))
            logging.info(
                f"[ExpManager] Firmware flashed OK. Waiting {reboot_wait}s for nodes to reboot…"
            )
            time.sleep(reboot_wait)
            return True
        except Exception as e:
            logging.error(f"[ExpManager] Firmware flash error: {e}")
            return False
        finally:
            try:
                ssh.close()
            except Exception:
                pass

    def _start_bridge(self):
        """Must be called with self._lock held."""
        iotlab_user = os.getenv("IOTLAB_USER", "")
        iotlab_pass = os.getenv("IOTLAB_PASSWORD") or None
        ssh_key = os.getenv("IOTLAB_SSH_KEY") or None
        ssh_passphrase = os.getenv("IOTLAB_SSH_PASSPHRASE") or None

        # Fall back to ~/.iotlabrc (preferred: keeps password out of .env)
        if not iotlab_pass:
            rc_user, rc_pass = read_iotlabrc()
            if rc_pass:
                iotlab_pass = rc_pass
            if not iotlab_user and rc_user:
                iotlab_user = rc_user

        def _on_dead_experiment():
            logging.warning(
                "[ExpManager] Serial proxies dead — stopping experiment and resubmitting…"
            )
            with self._lock:
                old_id = self._exp_id
                self._fitiot.stop_experiment(old_id)
                if old_id:
                    self._failed_exp_ids.add(old_id)
                self._exp_id = None
                self._bridge = None
                self._start()

        self._bridge = SerialBridge(
            site=self._site,
            username=iotlab_user or None,
            ssh_key_path=ssh_key,
            dead_experiment_callback=_on_dead_experiment,
        )

        arch = self._arch
        site = self._site

        def on_reading(node_id: str, data: str):
            self._publisher.on_serial_reading(
                node_id=node_id, data=data, arch=arch, site=site
            )

        self._bridge.add_callback(on_reading)
        self._bridge.start(self._exp_id)

    def _teardown(self):
        """Must be called with self._lock held."""
        if self._bridge:
            self._bridge.stop()
            self._bridge = None
        if self._exp_id:
            self._fitiot.stop_experiment(self._exp_id)
            self._exp_id = None
        self._nodes = []

    def _watchdog_loop(self):
        while not self._stopping:
            time.sleep(_WATCHDOG_INTERVAL)
            with self._lock:
                if self._stopping:
                    break
                bridge_ok = self._bridge and self._bridge.is_running()
                if not bridge_ok and self._exp_id:
                    logging.warning("[ExpManager] Bridge dropped — reconnecting…")
                    self._start_bridge()
                elif not bridge_ok and self._mode == "continuous":
                    logging.warning("[ExpManager] No active experiment — restarting…")
                    self._start()
                elif bridge_ok and self._exp_id and self._start_ms > 0:
                    # Detect when the IoT-LAB experiment ended externally (e.g. wall-time
                    # expired, replaced by a new submission).  After 15 min of silence,
                    # ask the API: if the experiment is gone, drop our reference and
                    # restart so _start() rediscovers the new experiment by name.
                    now_ms = int(time.time() * 1000)
                    last_r = self._publisher._last_reading_ms
                    data_age_ms = (now_ms - last_r) if last_r > 0 else (now_ms - self._start_ms)
                    if data_age_ms > _STALE_THRESHOLD_MS:
                        running_ids = {e["id"] for e in self._fitiot.get_running_experiments()}
                        if self._exp_id not in running_ids:
                            logging.warning(
                                f"[ExpManager] Experiment {self._exp_id} has ended; "
                                f"no data for {data_age_ms // 60000}min — "
                                "restarting to find new experiment."
                            )
                            self._bridge.stop()
                            self._bridge = None
                            self._exp_id = None
                            self._start()
                        else:
                            logging.info(
                                f"[ExpManager] No data for {data_age_ms // 60000}min "
                                "but experiment still running — bridge will reconnect."
                            )
