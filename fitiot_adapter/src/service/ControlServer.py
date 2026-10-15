"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
HTTP control endpoint for the fitiot_adapter.

Exposes:
  POST /start  — calls ensure_experiment_running() in a background thread
  GET  /status — returns current adapter state as JSON

Runs in a daemon thread alongside the MQTT loop.  The dashboard button can
POST /start directly rather than relying on the MQTT command path (which
requires the adapter to already be subscribed to the broker).

CORS headers are added to every response so the browser can reach this
endpoint from any origin (dashboard is served on a different port).
"""

import json
import logging
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer


class ControlServer:
    def __init__(self, experiment_manager, publisher):
        self._exp_manager = experiment_manager
        self._publisher = publisher
        port = int(os.getenv("FITIOT_CONTROL_PORT", "8766"))
        handler = self._make_handler(experiment_manager, publisher)
        self._server = HTTPServer(("0.0.0.0", port), handler)
        self._thread = threading.Thread(
            target=self._server.serve_forever,
            name="fitiot-http-ctrl",
            daemon=True,
        )

    def start(self):
        port = self._server.server_address[1]
        logging.info(f"[ControlServer] Listening on :{port}  (POST /start · GET /status)")
        self._thread.start()

    @staticmethod
    def _make_handler(exp_manager, publisher):
        class _Handler(BaseHTTPRequestHandler):
            def do_OPTIONS(self):
                self._cors_only(200)

            def do_POST(self):
                if self.path == "/start":
                    threading.Thread(
                        target=exp_manager.ensure_experiment_running,
                        name="http-ctrl-start",
                        daemon=True,
                    ).start()
                    self._json(200, {"ok": True, "message": "start triggered"})
                else:
                    self._json(404, {"error": "not found"})

            def do_GET(self):
                if self.path == "/status":
                    import time
                    now_ms = int(time.time() * 1000)
                    active_reqs = 0
                    if publisher._request_handler:
                        try:
                            active_reqs = len(publisher._request_handler.active_requests())
                        except Exception:
                            pass
                    recent = (
                        publisher._last_reading_ms > 0
                        and (now_ms - publisher._last_reading_ms) < 120_000
                    )
                    self._json(200, {
                        "state": "running" if recent else "idle",
                        "sensors": len(publisher._registered),
                        "active_requests": active_reqs,
                    })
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
                pass  # suppress noisy per-request access log

        return _Handler
