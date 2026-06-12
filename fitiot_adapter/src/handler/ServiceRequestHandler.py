"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Handles TSMatch SERVICE_REQUEST / DELETE_REQUEST messages.

In 'on_demand' streaming mode the handler starts or stops the FIT IoT-LAB
experiment depending on whether any active request matches a feature available
on FIT-IoT nodes.

In 'continuous' mode this handler is still active so it can log which requests
are being satisfied by FIT-IoT sensors, but it never terminates the experiment.
"""

import logging
import os

from util.FeatureDetector import feature_from_label, features_for_arch


class ServiceRequestHandler:
    """
    Tracks active TSMatch requests that involve FIT-IoT features.

    Parameters
    ----------
    experiment_manager : ExperimentManager
        The ExperimentManager instance that owns the FIT IoT-LAB experiment.
    arch : str
        Node architecture in use (e.g. 'm3', 'a8-m3').
    streaming_mode : str
        'continuous' | 'on_demand'
    """

    def __init__(self, experiment_manager, arch: str, streaming_mode: str):
        self._em = experiment_manager
        self._arch = arch
        self._mode = streaming_mode
        # uuid → feature string, for requests we are serving from FIT-IoT
        self._active: dict[str, str] = {}
        self._available_features = set(features_for_arch(arch))

    # ── MQTT message entry points ─────────────────────────────────────────────

    def service_request_received(self, payload: dict):
        uuid = payload.get("uuid") or payload.get("requestId")
        quantity_kind = (
            payload.get("QuantityKind")
            or payload.get("featureOfInterest")
            or ""
        )
        feature = feature_from_label(quantity_kind)
        if not feature or feature not in self._available_features:
            logging.debug(
                f"[SRHandler] Request {str(uuid)[:8]} for '{quantity_kind}' "
                f"is not a FIT-IoT feature — ignoring"
            )
            return

        self._active[uuid] = feature
        logging.info(
            f"[SRHandler] New request {str(uuid)[:8]} for {feature} "
            f"— FIT-IoT will serve this"
        )

        if self._mode == "on_demand":
            self._em.ensure_experiment_running()

    def delete_request_received(self, payload: dict):
        uuid = payload.get("uuid") or payload.get("requestId")
        if uuid in self._active:
            feature = self._active.pop(uuid)
            logging.info(
                f"[SRHandler] Request {str(uuid)[:8]} for {feature} deleted"
            )
            if self._mode == "on_demand" and not self._active:
                logging.info(
                    "[SRHandler] No more active FIT-IoT requests — "
                    "experiment will be stopped"
                )
                self._em.stop_experiment()

    def active_features(self) -> set[str]:
        return set(self._active.values())
