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

SerialBridge connects via SSH (key-based auth, no credentials in code),
launches `serial_aggregator -i <exp_id>` with a PTY (equivalent to ssh -tt),
and dispatches parsed lines to registered callbacks.
"""

import logging
import os
import select
import subprocess
import threading
import time

# Seconds between reconnect attempts when the SSH session drops or exits cleanly.
# IoT-LAB control-node serial proxy needs 30-60s to restart after a firmware flash.
_RECONNECT_DELAY = 60


class SerialBridge:
    """
    Streams serial output from all nodes of a FIT IoT-LAB experiment.

    Usage::

        def on_reading(node_id, data):
            print(node_id, data)

        bridge = SerialBridge(site="grenoble")
        bridge.add_callback(on_reading)
        bridge.start(exp_id=12345)   # non-blocking
        ...
        bridge.stop()
    """

    def __init__(
        self,
        site: str,
        username: str | None = None,
        ssh_key_path: str | None = None,
        dead_experiment_callback=None,
    ):
        self._site = site
        self._username = username or None
        self._ssh_key_path = ssh_key_path if ssh_key_path else None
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
        _dead_count = 0
        while self._running:
            try:
                self._connect_and_read()
                _dead_count = 0
            except RuntimeError as e:
                if "dead state" in str(e):
                    _dead_count += 1
                    if _dead_count >= 2:
                        logging.error(f"[SerialBridge] {e}")
                        self._running = False
                        if self._dead_experiment_cb:
                            self._dead_experiment_cb()
                        return
                    logging.warning(
                        f"[SerialBridge] Quick connection failure ({_dead_count}/2) — "
                        f"retrying after {_RECONNECT_DELAY}s: {e}"
                    )
                elif self._running:
                    logging.warning(f"[SerialBridge] Session error: {e}")
            except Exception as e:
                _dead_count = 0
                if self._running:
                    logging.warning(f"[SerialBridge] Session error: {e}")
            if self._running:
                logging.info(f"[SerialBridge] Reconnecting in {_RECONNECT_DELAY}s…")
                time.sleep(_RECONNECT_DELAY)

    def _connect_and_read(self):
        host = f"{self._site}.iot-lab.info"
        ssh_cmd = [
            "ssh", "-tt",
            "-o", "BatchMode=yes",
            "-o", "StrictHostKeyChecking=accept-new",
        ]
        if self._username:
            ssh_cmd += ["-l", self._username]

        if self._ssh_key_path:
            key_file = os.path.expanduser(self._ssh_key_path)
            if os.path.isdir(key_file):
                for name in ("id_ed25519", "id_rsa", "id_ecdsa", "id_dsa"):
                    candidate = os.path.join(key_file, name)
                    if os.path.isfile(candidate):
                        key_file = candidate
                        logging.info(f"[SerialBridge] Using SSH key: {candidate}")
                        break
                else:
                    key_file = None
            if key_file and os.path.isfile(key_file):
                ssh_cmd += ["-i", key_file]
            elif key_file:
                raise FileNotFoundError(f"SSH key not found: {key_file}")

        ssh_cmd += [host, f"serial_aggregator -i {int(self._exp_id)}"]
        logging.info(f"[SerialBridge] Connecting to {host}…")

        proc = subprocess.Popen(
            ssh_cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
        )

        buf = b""
        _NO_DATA_WARN_S = 120
        _NO_DATA_RESTART_S = 300
        _last_data_t = time.monotonic()
        _warned_no_data = False
        _start_t = time.monotonic()
        _startup_conn_errors = 0
        fd = proc.stdout.fileno()
        try:
            while self._running:
                r, _, _ = select.select([fd], [], [], 1.0)
                if r:
                    chunk = os.read(fd, 8192)
                    if not chunk:
                        break
                    buf += chunk
                    _last_data_t = time.monotonic()
                    _warned_no_data = False
                    while b"\n" in buf:
                        raw_line, buf = buf.split(b"\n", 1)
                        line = raw_line.decode("utf-8", errors="replace").strip("\r\n ")
                        if "ConnectionRefusedError" in line and (time.monotonic() - _start_t) < 30:
                            _startup_conn_errors += 1
                            if _startup_conn_errors >= 2:
                                raise RuntimeError(
                                    "serial_aggregator: node serial proxies are refusing "
                                    "connections — experiment nodes are in a dead state."
                                )
                        self._dispatch(line)

                if proc.poll() is not None:
                    while select.select([fd], [], [], 0)[0]:
                        remaining = os.read(fd, 8192)
                        if not remaining:
                            break
                        buf += remaining
                    for raw_line in buf.split(b"\n"):
                        line = raw_line.decode("utf-8", errors="replace").strip("\r\n ")
                        if line:
                            self._dispatch(line)
                    break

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
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
            exit_code = proc.returncode
            if exit_code not in (0, None, -15):  # -15 = SIGTERM from our own terminate()
                logging.error(f"[SerialBridge] ssh exited with code {exit_code}")
            uptime = time.monotonic() - _start_t
            if uptime < 10 and exit_code not in (0, None, -15):
                raise RuntimeError(
                    f"serial_aggregator exited immediately (code {exit_code}) — "
                    "node serial proxies may be refusing connections. "
                    "Experiment nodes may be in a dead state."
                )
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
