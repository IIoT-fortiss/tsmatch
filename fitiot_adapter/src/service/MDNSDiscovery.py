"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Discovers TSMatch infrastructure services via mDNS/DNS-SD (DISCOVERY_MODE=mdns).

Queries:
  _mqtt._tcp.local.          → Mosquitto broker host and port
  _tsdiscovery._tcp.local.   → Thing Discovery service (informational)

Falls back to BROKER_HOST / BROKER_PORT from .env if mDNS times out.
"""

import logging
import socket
import time
from typing import Optional, Tuple

try:
    from zeroconf import ServiceBrowser, Zeroconf
    _ZEROCONF_OK = True
except ImportError:
    _ZEROCONF_OK = False
    logging.warning("[mDNS] zeroconf not installed — mDNS discovery unavailable")


class MDNSDiscovery:
    """Browse mDNS for MQTT broker and Thing Discovery service."""

    MQTT_TYPE = "_mqtt._tcp.local."
    TSDISCOVERY_TYPE = "_tsdiscovery._tcp.local."

    def __init__(self, timeout: float = 5.0):
        self._timeout = timeout

    def find_broker(self) -> Optional[Tuple[str, int]]:
        """Return (host, port) for the MQTT broker, or None."""
        if not _ZEROCONF_OK:
            return None
        result = self._browse_first(self.MQTT_TYPE)
        if result:
            logging.info(f"[mDNS] Broker discovered: {result[0]}:{result[1]}")
        else:
            logging.warning("[mDNS] No _mqtt._tcp service found — will use .env BROKER_HOST")
        return result

    def find_thing_discovery(self) -> Optional[Tuple[str, int]]:
        """Return (host, port) for the Thing Discovery service, or None."""
        if not _ZEROCONF_OK:
            return None
        return self._browse_first(self.TSDISCOVERY_TYPE)

    # ── internal ──────────────────────────────────────────────────────────────

    def _browse_first(self, service_type: str) -> Optional[Tuple[str, int]]:
        zc = Zeroconf()
        found: list = []

        class _Listener:
            def add_service(self, zc_, type_, name):
                info = zc_.get_service_info(type_, name)
                if info and info.addresses:
                    host = socket.inet_ntoa(info.addresses[0])
                    found.append((host, info.port))

            def remove_service(self, *_):
                pass

            def update_service(self, *_):
                pass

        try:
            ServiceBrowser(zc, service_type, _Listener())
            deadline = time.monotonic() + self._timeout
            while not found and time.monotonic() < deadline:
                time.sleep(0.1)
        finally:
            zc.close()

        return found[0] if found else None
