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

from service.FITIoTClient import FITIoTClient
from service.SerialBridge import SerialBridge
from handler.ObservationPublisher import ObservationPublisher
from util.IotlabAuth import read_iotlabrc

# Seconds between watchdog checks (bridge still alive? experiment still up?)
_WATCHDOG_INTERVAL = 60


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
    ):
        self._fitiot = fitiot_client
        self._publisher = publisher
        self._site = site
        self._arch = arch
        self._num_nodes = num_nodes
        self._duration = duration_minutes
        self._exp_name = experiment_name
        self._mode = streaming_mode

        self._exp_id: int | None = None
        self._nodes: list[dict] = []
        self._bridge: SerialBridge | None = None
        self._lock = threading.Lock()
        self._stopping = False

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

        # Try to reuse an already-running experiment
        running = self._fitiot.get_running_experiments()
        for exp in running:
            if exp.get("name", "").startswith(self._exp_name):
                self._exp_id = exp["id"]
                logging.info(f"[ExpManager] Reusing running experiment id={self._exp_id}")
                break

        if self._exp_id is None:
            # Submit a fresh experiment
            exp_id = self._fitiot.submit_experiment(
                name=self._exp_name,
                duration_minutes=self._duration,
                site=self._site,
                arch=self._arch,
                num_nodes=self._num_nodes,
            )
            if exp_id is None:
                logging.error("[ExpManager] Failed to submit experiment")
                return
            self._exp_id = exp_id

        # Wait for Running state
        if not self._fitiot.wait_for_running(self._exp_id):
            logging.error(f"[ExpManager] Experiment {self._exp_id} never reached Running")
            self._exp_id = None
            return

        # Fetch assigned nodes
        self._nodes = self._fitiot.get_experiment_nodes(self._exp_id)
        logging.info(f"[ExpManager] Experiment {self._exp_id}: {len(self._nodes)} nodes")

        # Start serial bridge
        self._start_bridge()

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

        self._bridge = SerialBridge(
            site=self._site,
            username=iotlab_user,
            password=iotlab_pass,
            ssh_key_path=ssh_key,
            ssh_key_passphrase=ssh_passphrase,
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
