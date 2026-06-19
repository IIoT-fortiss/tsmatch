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

_FITIOT_LOCATIONS = frozenset(("fitiot", "fitiotlab", "fitiotlab", "fitiotelab"))


def _is_fitiot_location(location: str) -> bool:
    return location.lower().replace("-", "").replace(" ", "") in _FITIOT_LOCATIONS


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
        # uuid → {feature, location, fitiot} for requests we are serving from FIT-IoT
        self._active: dict[str, dict] = {}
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

        location = payload.get("location") or ""
        # Empty location = wildcard ("give me this from anywhere") — FIT-IoT responds.
        # Only suppress aggregation when an explicit non-FIT-IoT location is given.
        fitiot = _is_fitiot_location(location) or not location.strip()

        self._active[uuid] = {"feature": feature, "location": location, "fitiot": fitiot}
        if fitiot:
            logging.info(
                f"[SRHandler] New request {str(uuid)[:8]} for {feature} "
                f"location='{location}' — FIT-IoT aggregation active"
            )
        else:
            logging.info(
                f"[SRHandler] New request {str(uuid)[:8]} for {feature} "
                f"location='{location}' — skipping FIT-IoT aggregation (explicit non-FIT-IoT location)"
            )

        if self._mode == "on_demand":
            self._em.ensure_experiment_running()

    def delete_request_received(self, payload: dict):
        uuid = payload.get("uuid") or payload.get("requestId")
        if uuid in self._active:
            info = self._active.pop(uuid)
            logging.info(
                f"[SRHandler] Request {str(uuid)[:8]} for {info['feature']} deleted"
            )
            if self._mode == "on_demand" and not self._active:
                logging.info(
                    "[SRHandler] No more active FIT-IoT requests — "
                    "experiment will be stopped"
                )
                self._em.stop_experiment()

    def active_requests(self) -> dict:
        return self._active

    def active_features(self) -> set[str]:
        return {v["feature"] for v in self._active.values()}

    def fitiot_requests_for_feature(self, feature: str) -> list[str]:
        """Return UUIDs of active requests that target this feature with FIT-IoT location."""
        return [
            uuid
            for uuid, info in self._active.items()
            if info["feature"] == feature and info["fitiot"]
        ]
