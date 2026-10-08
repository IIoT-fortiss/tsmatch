"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
REST API client for FIT IoT-LAB.
Handles experiment lifecycle: submit, poll, query nodes, stop.
API reference: https://www.iot-lab.info/api/
"""

import json
import logging
import time
import requests

# Map simple arch names (from .env) to IoT-LAB archi:radio format
_ARCHI_MAP = {
    "m3": "m3:at86rf231",
    "a8": "a8:at86rf231",
    "a8-m3": "a8:at86rf231",
}

IOTLAB_API = "https://www.iot-lab.info/api"

# How long (seconds) to wait between state polls when an experiment is booting
_POLL_INTERVAL = 15


class FITIoTClient:
    """
    Thin wrapper around the IoT-LAB REST API.
    All methods return Python objects; None / [] on error.
    """

    def __init__(self, username: str, password: str):
        self._auth = (username, password)
        self._session = requests.Session()
        self._session.auth = self._auth
        self._session.headers.update({"Accept": "application/json"})

    # ── experiment management ────────────────────────────────────────────────

    def get_running_experiments(self) -> list[dict]:
        """Return experiments currently in 'Running' state owned by this user."""
        return self._get_experiments(state="Running")

    def get_waiting_experiments(self) -> list[dict]:
        return self._get_experiments(state="Waiting")

    def _get_experiments(self, state: str) -> list[dict]:
        try:
            r = self._session.get(
                f"{IOTLAB_API}/experiments",
                params={"state": state},
                timeout=15,
            )
            r.raise_for_status()
            return r.json().get("items", [])
        except Exception as e:
            logging.error(f"[FIT-IoT] get_experiments({state}): {e}")
            return []

    def get_experiment(self, exp_id: int) -> dict | None:
        try:
            r = self._session.get(f"{IOTLAB_API}/experiments/{exp_id}", timeout=15)
            r.raise_for_status()
            return r.json()
        except Exception as e:
            logging.error(f"[FIT-IoT] get_experiment({exp_id}): {e}")
            return None

    def submit_experiment(
        self,
        name: str,
        duration_minutes: int,
        site: str,
        arch: str,
        num_nodes: int,
        node_ids: list[str] | None = None,
    ) -> int | None:
        """
        Submit a new experiment and return its id, or None on failure.

        node_ids: optional list of specific node short IDs like ['m3-103', 'm3-104'].
        When given, uses physical (fixed) selection.  Otherwise picks any-available nodes.
        """
        archi = _ARCHI_MAP.get(arch, f"{arch}:at86rf231")
        if node_ids:
            # Physical node selection: request specific nodes by network address
            node_addresses = [f"{nid}.{site}.iot-lab.info" for nid in node_ids]
            body = {
                "name": name,
                "duration": duration_minutes,
                "type": "physical",
                "nodes": node_addresses,
            }
            desc = f"{len(node_ids)} specific nodes@{site}"
        else:
            body = {
                "name": name,
                "duration": duration_minutes,
                "type": "alias",
                "nodes": [
                    {
                        "alias": "1",
                        "nbnodes": num_nodes,
                        "properties": {
                            "archi": archi,
                            "mobile": False,
                            "site": site,
                        },
                    }
                ],
            }
            desc = f"{num_nodes}×{arch}@{site}"
        try:
            r = self._session.post(
                f"{IOTLAB_API}/experiments",
                files={"experiment": (None, json.dumps(body), "application/json")},
                timeout=30,
            )
            r.raise_for_status()
            exp_id = r.json().get("id")
            logging.info(f"[FIT-IoT] Submitted experiment id={exp_id} ({desc}, {duration_minutes}min)")
            return exp_id
        except Exception as e:
            logging.error(f"[FIT-IoT] submit_experiment: {e}")
            return None

    def wait_for_running(self, exp_id: int, timeout: int = 300) -> bool:
        """
        Poll experiment state until 'Running' or until timeout (seconds).
        Returns True when running, False on error or timeout.
        """
        deadline = time.time() + timeout
        logging.info(f"[FIT-IoT] Waiting for experiment {exp_id} to start (timeout={timeout}s)…")
        while time.time() < deadline:
            exp = self.get_experiment(exp_id)
            if exp is None:
                time.sleep(_POLL_INTERVAL)
                continue
            state = exp.get("state", "")
            logging.info(f"[FIT-IoT] Experiment {exp_id} state: {state}")
            if state == "Running":
                return True
            if state in ("Error", "Terminated", "Stopped", "Finishing"):
                logging.error(f"[FIT-IoT] Experiment {exp_id} entered terminal state: {state}")
                return False
            time.sleep(_POLL_INTERVAL)
        logging.error(f"[FIT-IoT] Experiment {exp_id} did not reach Running within {timeout}s")
        return False

    def stop_experiment(self, exp_id: int) -> bool:
        try:
            r = self._session.delete(f"{IOTLAB_API}/experiments/{exp_id}", timeout=15)
            r.raise_for_status()
            logging.info(f"[FIT-IoT] Stopped experiment {exp_id}")
            return True
        except Exception as e:
            logging.error(f"[FIT-IoT] stop_experiment({exp_id}): {e}")
            return False

    # ── node queries ─────────────────────────────────────────────────────────

    def get_experiment_nodes(self, exp_id: int) -> list[dict]:
        """
        Return the nodes assigned to a running experiment.
        Each dict has at least: 'network_address', 'archi', 'site'.
        """
        try:
            r = self._session.get(
                f"{IOTLAB_API}/experiments/{exp_id}/nodes",
                timeout=15,
            )
            r.raise_for_status()
            return r.json().get("items", [])
        except Exception as e:
            logging.error(f"[FIT-IoT] get_experiment_nodes({exp_id}): {e}")
            return []

    def get_available_nodes(self, site: str | None = None, arch: str | None = None) -> list[dict]:
        """
        Return nodes that are currently available (not reserved by another experiment).
        """
        params: dict = {"state": "Alive"}
        if site:
            params["site"] = site
        if arch:
            params["archi"] = arch
        try:
            r = self._session.get(f"{IOTLAB_API}/nodes", params=params, timeout=20)
            r.raise_for_status()
            return r.json().get("items", [])
        except Exception as e:
            logging.error(f"[FIT-IoT] get_available_nodes: {e}")
            return []

    # ── helpers ───────────────────────────────────────────────────────────────

    @staticmethod
    def node_id_from_address(network_address: str) -> str:
        """
        Extract a short node id from a network address.
        e.g. "m3-12.grenoble.iot-lab.info" → "m3-12"
        """
        return network_address.split(".")[0]

    @staticmethod
    def site_from_address(network_address: str) -> str:
        """
        e.g. "m3-12.grenoble.iot-lab.info" → "grenoble"
        """
        parts = network_address.split(".")
        return parts[1] if len(parts) > 1 else "unknown"
