"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
SSH bridge to the FIT IoT-LAB serial aggregator.

The IoT-LAB serial aggregator runs on the site frontend (e.g.
grenoble.iot-lab.info).  It multiplexes the serial output of every node in the
experiment onto a single SSH channel, one line per reading:

    <unix_ts>;<node_id>;<data>
    1717000000.123456;m3-1;{"temperature":23.5}

SerialBridge connects via SSH (password or key), launches
`serial_aggregator -i <exp_id>`, and dispatches parsed lines to registered
callbacks.
"""

import logging
import threading
import time

import paramiko

# Seconds between reconnect attempts when the SSH session drops or exits cleanly.
# IoT-LAB control-node serial proxy needs 30-60s to restart after a firmware flash.
_RECONNECT_DELAY = 60


class SerialBridge:
    """
    Streams serial output from all nodes of a FIT IoT-LAB experiment.

    Usage::

        def on_reading(node_id, data):
            print(node_id, data)

        bridge = SerialBridge(site="grenoble", username="alice",
                              password="secret")
        bridge.add_callback(on_reading)
        bridge.start(exp_id=12345)   # non-blocking
        ...
        bridge.stop()
    """

    def __init__(
        self,
        site: str,
        username: str,
        password: str | None = None,
        ssh_key_path: str | None = None,
        ssh_key_passphrase: str | None = None,
        dead_experiment_callback=None,
    ):
        self._site = site
        self._username = username
        self._password = password
        self._ssh_key_path = ssh_key_path if ssh_key_path else None
        self._ssh_key_passphrase = ssh_key_passphrase
        self._dead_experiment_cb = dead_experiment_callback
        self._exp_id: int | None = None
        self._callbacks: list = []
        self._running = False
        self._thread: threading.Thread | None = None

    # ── public API ────────────────────────────────────────────────────────────

    def add_callback(self, fn):
        """Register fn(node_id: str, data: str) called for each serial line."""
        self._callbacks.append(fn)

    def start(self, exp_id: int):
        """
        Start the background reader thread.  Safe to call multiple times;
        subsequent calls with a different exp_id restart the connection.
        """
        if self._running:
            self.stop()
        self._exp_id = exp_id
        self._running = True
        self._thread = threading.Thread(
            target=self._run_loop, name="serial-bridge", daemon=True
        )
        self._thread.start()
        logging.info(f"[SerialBridge] Started for experiment {exp_id} on {self._site}")

    def stop(self):
        """Signal the reader thread to exit."""
        self._running = False
        logging.info("[SerialBridge] Stop requested")

    def is_running(self) -> bool:
        return self._running and self._thread is not None and self._thread.is_alive()

    # ── internal ──────────────────────────────────────────────────────────────

    def _run_loop(self):
        """
        Outer loop that reconnects whenever the SSH session drops.
        Always waits _RECONNECT_DELAY seconds between attempts to avoid
        hammering the IoT-LAB one-shot serial proxy during node reboots.
        """
        while self._running:
            try:
                self._connect_and_read()
            except paramiko.BadAuthenticationType:
                # Server rejected our auth method outright — retrying will never help.
                logging.error(
                    f"[SerialBridge] {self._site}.iot-lab.info requires public-key auth. "
                    "Set IOTLAB_SSH_KEY in .env to your IoT-LAB SSH private key path "
                    "and ensure the public key is registered in your IoT-LAB account settings. "
                    "Stopping bridge."
                )
                self._running = False
                return
            except paramiko.PasswordRequiredException:
                # Key is passphrase-protected and not available via agent — retrying will never help.
                logging.error(
                    "[SerialBridge] SSH key is passphrase-protected. "
                    "Load it into ssh-agent before starting the adapter: "
                    "ssh-add $IOTLAB_SSH_KEY. Stopping bridge."
                )
                self._running = False
                return
            except RuntimeError as e:
                if "dead state" in str(e):
                    logging.error(f"[SerialBridge] {e}")
                    self._running = False
                    if self._dead_experiment_cb:
                        self._dead_experiment_cb()
                    return
                if self._running:
                    logging.warning(f"[SerialBridge] Session error: {e}")
            except Exception as e:
                if self._running:
                    logging.warning(f"[SerialBridge] Session error: {e}")
            if self._running:
                logging.info(f"[SerialBridge] Reconnecting in {_RECONNECT_DELAY}s…")
                time.sleep(_RECONNECT_DELAY)

    def _connect_and_read(self):
        host = f"{self._site}.iot-lab.info"
        ssh = paramiko.SSHClient()
        ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        import os as _os
        # Expand ~ and resolve key path; if it's a directory, scan for common key filenames.
        key_file = _os.path.expanduser(self._ssh_key_path) if self._ssh_key_path else None
        if key_file and _os.path.isdir(key_file):
            for name in ("id_ed25519", "id_rsa", "id_ecdsa", "id_dsa"):
                candidate = _os.path.join(key_file, name)
                if _os.path.isfile(candidate):
                    key_file = candidate
                    logging.info(f"[SerialBridge] Using SSH key: {candidate}")
                    break
            else:
                key_file = None

        connect_kwargs: dict = {
            "hostname": host,
            "username": self._username,
            "timeout": 30,
            "look_for_keys": True,
            "allow_agent": True,
        }
        if key_file and _os.path.exists(key_file):
            connect_kwargs["key_filename"] = key_file
            if self._ssh_key_passphrase:
                connect_kwargs["passphrase"] = self._ssh_key_passphrase
        elif key_file:
            logging.error(
                f"[SerialBridge] SSH key not found: {key_file} — "
                f"update IOTLAB_SSH_KEY in .env (currently '{self._ssh_key_path}')"
            )
            raise FileNotFoundError(f"SSH key not found: {key_file}")
        elif self._password:
            connect_kwargs["password"] = self._password

        logging.info(f"[SerialBridge] Connecting to {host}…")
        ssh.connect(**connect_kwargs)
        logging.info(f"[SerialBridge] SSH connected to {host}")

        # Configure remote ~/.iotlabrc via iotlab-auth so serial_aggregator can
        # authenticate.  Drain stdout+stderr before recv_exit_status() to avoid
        # the paramiko buffer-deadlock (recv_exit_status blocks if stdout is
        # full and unread).
        if self._password:
            try:
                _si, _so, _se = ssh.exec_command(
                    f"iotlab-auth -u {self._username} -p {self._password}"
                )
                out = _so.read().decode("utf-8", errors="replace").strip()
                err = _se.read().decode("utf-8", errors="replace").strip()
                code = _so.channel.recv_exit_status()
                if code != 0:
                    logging.warning(
                        f"[SerialBridge] iotlab-auth exited {code}: {err or out}"
                    )
                else:
                    logging.info("[SerialBridge] Remote ~/.iotlabrc configured via iotlab-auth")
            except Exception as auth_e:
                logging.warning(f"[SerialBridge] iotlab-auth error: {auth_e}")

        # tail -f /dev/null keeps stdin open indefinitely; without this,
        # serial_aggregator's input() call raises EOFError immediately when
        # run non-interactively (paramiko exec_command, no TTY) and exits.
        cmd = f"tail -f /dev/null | serial_aggregator -i {self._exp_id}"
        logging.info(f"[SerialBridge] Launching: {cmd}")
        _stdin, stdout, stderr = ssh.exec_command(cmd, timeout=None)
        channel = stdout.channel

        buf = b""
        _NO_DATA_WARN_S = 120   # warn if silent for this long
        _NO_DATA_RESTART_S = 300  # exit loop so watchdog reconnects bridge
        _last_data_t = time.monotonic()
        _warned_no_data = False
        _start_t = time.monotonic()
        _startup_conn_errors = 0  # count stdout ConnectionRefused lines in startup window
        try:
            while self._running:
                if channel.recv_ready():
                    chunk = channel.recv(8192)
                    if not chunk:
                        break
                    buf += chunk
                    _last_data_t = time.monotonic()
                    _warned_no_data = False
                    while b"\n" in buf:
                        raw_line, buf = buf.split(b"\n", 1)
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        # IoT-LAB serial_aggregator outputs node proxy errors on stdout as
                        # "<ts>;<node>;ConnectionRefusedError(...)". Detect dead experiment.
                        if "ConnectionRefusedError" in line and (time.monotonic() - _start_t) < 30:
                            _startup_conn_errors += 1
                            if _startup_conn_errors >= 2:
                                raise RuntimeError(
                                    "serial_aggregator: node serial proxies are refusing "
                                    "connections — experiment nodes are in a dead state."
                                )
                        self._dispatch(line)
                elif channel.exit_status_ready():
                    # Drain remaining stdout
                    while channel.recv_ready():
                        buf += channel.recv(8192)
                    for raw_line in buf.split(b"\n"):
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        if line:
                            self._dispatch(line)
                    # Log any stderr to help diagnose failures
                    err = stderr.read().decode("utf-8", errors="replace").strip()
                    exit_code = channel.recv_exit_status()
                    if err:
                        logging.error(f"[SerialBridge] serial_aggregator stderr: {err}")
                    if exit_code != 0:
                        logging.error(
                            f"[SerialBridge] serial_aggregator exited with code {exit_code}"
                        )
                    # If the aggregator exited within a few seconds with all nodes
                    # refusing connections, the experiment's serial proxies are dead.
                    # Signal the caller so ExperimentManager can resubmit.
                    uptime = time.monotonic() - _start_t
                    if uptime < 10 and err and "ConnectionRefused" in err:
                        raise RuntimeError(
                            f"serial_aggregator exited immediately — "
                            "all node serial proxies refused connection. "
                            "Experiment nodes are in a dead state."
                        )
                    break
                else:
                    silent_s = time.monotonic() - _last_data_t
                    if not _warned_no_data and silent_s > _NO_DATA_WARN_S:
                        logging.warning(
                            f"[SerialBridge] No data from serial_aggregator for "
                            f"{_NO_DATA_WARN_S}s — nodes may lack firmware. "
                            "Flash with IOTLAB_FIRMWARE_PATH or force a new experiment "
                            "by clearing IOTLAB_EXPERIMENT_ID in .env."
                        )
                        _warned_no_data = True
                    if silent_s > _NO_DATA_RESTART_S:
                        logging.warning(
                            f"[SerialBridge] Still no data after {_NO_DATA_RESTART_S}s — "
                            "exiting session so watchdog can reconnect the bridge."
                        )
                        break
                    time.sleep(0.05)
        finally:
            channel.close()
            ssh.close()
            logging.info("[SerialBridge] SSH session closed")

    def _dispatch(self, line: str):
        """
        Parse `<ts>;<node_id>;<data>` and invoke all registered callbacks.
        Lines that do not match the expected format are silently ignored.
        """
        if not line:
            return
        parts = line.split(";", 2)
        if len(parts) < 3:
            return
        _, node_id, data = parts
        node_id = node_id.strip()
        data = data.strip()
        if not node_id or not data:
            return
        logging.debug(f"[SerialBridge] {node_id}: {data}")
        for cb in self._callbacks:
            try:
                cb(node_id, data)
            except Exception as e:
                logging.warning(f"[SerialBridge] Callback error for {node_id}: {e}")
