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

# Seconds between reconnect attempts when the SSH session drops
_RECONNECT_DELAY = 30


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
    ):
        self._site = site
        self._username = username
        self._password = password
        self._ssh_key_path = ssh_key_path if ssh_key_path else None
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
        """
        while self._running:
            try:
                self._connect_and_read()
            except Exception as e:
                if self._running:
                    logging.warning(
                        f"[SerialBridge] Session error: {e}. "
                        f"Reconnecting in {_RECONNECT_DELAY}s…"
                    )
                    time.sleep(_RECONNECT_DELAY)

    def _connect_and_read(self):
        host = f"{self._site}.iot-lab.info"
        ssh = paramiko.SSHClient()
        ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        connect_kwargs: dict = {
            "hostname": host,
            "username": self._username,
            "timeout": 30,
        }
        if self._ssh_key_path:
            connect_kwargs["key_filename"] = self._ssh_key_path
        else:
            connect_kwargs["password"] = self._password

        logging.info(f"[SerialBridge] Connecting to {host}…")
        ssh.connect(**connect_kwargs)
        logging.info(f"[SerialBridge] SSH connected to {host}")

        transport = ssh.get_transport()
        channel = transport.open_session()
        channel.exec_command(f"serial_aggregator -i {self._exp_id}")

        buf = b""
        try:
            while self._running:
                if channel.recv_ready():
                    chunk = channel.recv(8192)
                    if not chunk:
                        break
                    buf += chunk
                    while b"\n" in buf:
                        raw_line, buf = buf.split(b"\n", 1)
                        line = raw_line.decode("utf-8", errors="replace").strip()
                        self._dispatch(line)
                elif channel.exit_status_ready():
                    break
                else:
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
        for cb in self._callbacks:
            try:
                cb(node_id, data)
            except Exception as e:
                logging.warning(f"[SerialBridge] Callback error for {node_id}: {e}")
