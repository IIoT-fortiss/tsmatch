#!/usr/bin/env python3
"""
FIT IoT-LAB adapter watchdog — always-on host-level HTTP server.

POST /start
  Container running  → forward to adapter's internal ControlServer (:8766)
  Container stopped  → docker start fitiot_adapter

GET /status
  Returns {"running": <bool>, "container": "<name>"}

Run as a systemd service (fitiot_watchdog.service) so it survives reboots.
The dashboard button POSTs to this endpoint regardless of container state.

Environment variables (with defaults):
  FITIOT_WATCHDOG_PORT   = 8765   port this watchdog listens on
  FITIOT_CONTROL_PORT    = 8766   adapter's internal ControlServer port
  FITIOT_CONTAINER_NAME  = fitiot_adapter
"""

import json
import logging
import os
import subprocess
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

logging.basicConfig(
    format="%(asctime)s %(levelname)-8s %(message)s",
    datefmt="%H:%M:%S",
    level=logging.INFO,
)

WATCHDOG_PORT     = int(os.environ.get("FITIOT_WATCHDOG_PORT", "8765"))
ADAPTER_CTRL_PORT = int(os.environ.get("FITIOT_CONTROL_PORT", "8766"))
CONTAINER_NAME    = os.environ.get("FITIOT_CONTAINER_NAME", "fitiot_adapter")


def _container_running():
    result = subprocess.run(
        ["docker", "ps", "--filter", f"name=^/{CONTAINER_NAME}$", "--format", "{{.Names}}"],
        capture_output=True, text=True,
    )
    return CONTAINER_NAME in result.stdout


def _docker_start():
    result = subprocess.run(
        ["docker", "start", CONTAINER_NAME],
        capture_output=True, text=True,
    )
    return result.returncode == 0, (result.stdout.strip() or result.stderr.strip())


def _adapter_start():
    """Forward POST /start to the adapter's internal ControlServer."""
    try:
        req = urllib.request.Request(
            f"http://127.0.0.1:{ADAPTER_CTRL_PORT}/start",
            data=b"",
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=5):
            return True
    except Exception:
        return False


class _Handler(BaseHTTPRequestHandler):
    def do_OPTIONS(self):
        self._cors_only(200)

    def do_POST(self):
        if self.path == "/start":
            if _container_running():
                logging.info("[watchdog] Container up — forwarding /start to adapter")
                _adapter_start()
                self._json(200, {"ok": True, "source": "adapter"})
            else:
                logging.info(f"[watchdog] Container stopped — running docker start {CONTAINER_NAME}")
                ok, msg = _docker_start()
                if ok:
                    logging.info(f"[watchdog] docker start OK")
                    self._json(200, {"ok": True, "source": "docker-start"})
                else:
                    logging.error(f"[watchdog] docker start failed: {msg}")
                    self._json(500, {"ok": False, "error": msg})
        else:
            self._json(404, {"error": "not found"})

    def do_GET(self):
        if self.path == "/status":
            self._json(200, {"running": _container_running(), "container": CONTAINER_NAME})
        else:
            self._json(404, {"error": "not found"})

    def _cors_only(self, code):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def _json(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt, *args):
        pass  # suppress per-request access log noise


if __name__ == "__main__":
    server = HTTPServer(("0.0.0.0", WATCHDOG_PORT), _Handler)
    logging.info(f"[watchdog] Listening on :{WATCHDOG_PORT}  (POST /start · GET /status)")
    server.serve_forever()
