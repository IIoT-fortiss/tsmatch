"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Publishes FIT IoT-LAB readings as TSMatch RAW_OBSERVATION messages and
registers nodes on the DISCOVERY topic the first time each sensor is seen.

RAW_OBSERVATION format (matches existing engine expectation):
  {
    "sensorId": "urn:fitiot:<site>:<node_id>:<feature_lower>",
    "result": <float>,
    "name": "Observation of <Feature> Sensor",
    "phenomenonTime": <unix_ms>
  }

DISCOVERY format (matches what semantic_matchmaking expects from things):
  {
    "sensor": {
      "name": "<Feature> Sensor",
      "objectId": "urn:fitiot:<site>:<node_id>:<feature_lower>",
      "thing_objectId": "urn:fitiot:<site>:<node_id>",
      "thing_name": "FIT IoT-LAB <SITE> <node_id>",
      "source": "urn:fitiot:<site>:<node_id>",
      "unitOfMeasurement_name": "<unit_name>",
      "description": "<description>",
      "parentObjectId": "urn:fitiot:<site>:<node_id>"
    },
    "location": {
      "building": {"name": "FIT IoT-LAB", "address": "<site>, FR"},
      "floor": "testbed",
      "room": "<node_id>"
    }
  }
"""

import json
import logging
import os
import threading
import time

from util.FeatureDetector import FEATURE_MAP, features_for_arch, parse_serial_line
import util.Neo4jWriter as Neo4jWriter

_STATUS_INTERVAL = 60  # seconds between timer-driven status publishes


class ObservationPublisher:
    """
    Receives (node_id, data, arch, site) tuples from SerialBridge,
    parses them, and publishes to TSMatch via the shared MQTT client.
    """

    def __init__(self, mqtt_client, serial_format: str = "auto", discovery_mode: str = "coaty"):
        self._mqtt = mqtt_client
        self._fmt = serial_format
        self._discovery_mode = discovery_mode.lower()
        # Sensors registered in the current experiment (cleared on reset, used for agg sizing).
        self._registered: set[str] = set()
        # Sensor objectIds for which DISCOVERY was ever published (never cleared — prevents
        # duplicate DISCOVERY floods in the Discover page across bridge/experiment restarts).
        self._published_oids: set[str] = set()
        # Sensor objectIds already written to Neo4j (never cleared — upsert is idempotent
        # but we avoid repeating it on every serial reading for deferred features).
        self._neo4j_written: set[str] = set()
        # Optional: wired after construction to gate DISCOVERY on active features
        self._request_handler = None
        # Heartbeat: count readings received, log once per minute
        self._reading_count: int = 0
        self._last_heartbeat_ms: int = 0
        # Timestamp of last received reading — used to detect bridge-disconnect gaps
        self._last_reading_ms: int = 0
        # Diagnostic: log first N raw serial lines at INFO to verify data format
        self._diag_lines_remaining: int = 10
        # Timer-based status publish — fires every 60s regardless of data flow
        self._status_timer: threading.Timer | None = None
        self._schedule_status_timer()

    def _schedule_status_timer(self):
        self._status_timer = threading.Timer(_STATUS_INTERVAL, self._status_tick)
        self._status_timer.daemon = True
        self._status_timer.start()

    def _status_tick(self):
        self.publish_status()
        self._schedule_status_timer()

    def publish_status(self):
        """Publish current adapter status to FITIOT_STATUS. Safe to call at any time."""
        now_ms = int(time.time() * 1000)
        active_reqs = len(self._request_handler.active_requests()) if self._request_handler else 0
        recent_data = self._last_reading_ms > 0 and (now_ms - self._last_reading_ms) < 120_000
        topic = os.getenv("TOPIC_FITIOT_STATUS", "fortiss-org.TSMATCH.NDATA.FITIOT_STATUS")
        self._mqtt.publish(topic, json.dumps({
            "state": "running" if recent_data else "idle",
            "sensors": len(self._registered),
            "active_requests": active_reqs,
            "ts": now_ms,
        }))

    def set_request_handler(self, handler):
        """Wire the ServiceRequestHandler so aggregation can query active FIT-IoT requests."""
        self._request_handler = handler

    def on_serial_reading(self, node_id: str, data: str, arch: str, site: str):
        """
        Entry point called by SerialBridge for every received line.
        """
        if self._diag_lines_remaining > 0:
            logging.info(f"[Publisher] Serial data from {node_id}: {data[:120]!r}")
            self._diag_lines_remaining -= 1

        readings = parse_serial_line(data, self._fmt)
        if not readings:
            return

        now_ms = int(time.time() * 1000)

        self._last_reading_ms = now_ms

        self._reading_count += 1
        if now_ms - self._last_heartbeat_ms >= 60_000:
            active_reqs = len(self._request_handler.active_requests()) if self._request_handler else 0
            logging.info(
                f"[Publisher] Heartbeat: {self._reading_count} readings in last minute, "
                f"{len(self._registered)} sensors registered, "
                f"{active_reqs} active requests"
            )
            readings_this_min = self._reading_count
            self._reading_count = 0
            self._last_heartbeat_ms = now_ms
            status_topic = os.getenv("TOPIC_FITIOT_STATUS", "fortiss-org.TSMATCH.NDATA.FITIOT_STATUS")
            self._mqtt.publish(status_topic, json.dumps({
                "state": "running",
                "sensors": len(self._registered),
                "readings_per_min": readings_this_min,
                "active_requests": active_reqs,
                "ts": now_ms,
            }))

        for feature, value in readings.items():
            if feature not in FEATURE_MAP:
                continue
            sensor_id = self._sensor_id(site, node_id, feature)
            self._ensure_registered(sensor_id, node_id, arch, site, feature)
            self._publish_observation(sensor_id, feature, value, now_ms)

    # ── private ───────────────────────────────────────────────────────────────

    @staticmethod
    def _sensor_id(site: str, node_id: str, feature: str) -> str:
        return f"urn:fitiot:{site}:{node_id}:{feature.lower()}"

    @staticmethod
    def _thing_id(site: str, node_id: str) -> str:
        return f"urn:fitiot:{site}:{node_id}"

    def _ensure_registered(
        self, sensor_id: str, node_id: str, arch: str, site: str, feature: str
    ):
        """
        Tracks a sensor for aggregation and, when appropriate, publishes DISCOVERY.

        Two independent concerns:
          _registered    — sensors known to the aggregation engine this session.
                           Always updated; cleared on experiment reset.
          _published_oids — sensors for which DISCOVERY was sent to the broker.
                           Never cleared; prevents duplicate Discover entries on
                           restart. Only populated when the feature is actively
                           requested (or no request handler exists).

        This separation means:
          - Unrequested features (e.g. Temperature when only Pressure is active)
            are tracked internally for correct aggregation sizing but do NOT
            appear in the Discover page.
          - When a feature is later requested, the next reading for that feature
            triggers DISCOVERY publication automatically.
        """
        self._registered.add(sensor_id)

        meta = FEATURE_MAP[feature]
        thing_id = self._thing_id(site, node_id)

        # Always write to Neo4j so data_aggregation can find this sensor for any
        # QuantityKind request — regardless of which features are currently active.
        # _neo4j_written prevents re-upsert on every reading for deferred features.
        if sensor_id not in self._neo4j_written and self._discovery_mode != "mdns":
            Neo4jWriter.upsert_sensor(
                sensor_id=sensor_id,
                sensor_name=meta["sensor_name"],
                thing_id=thing_id,
                thing_name=f"FIT IoT-LAB {site.upper()} {node_id}",
                unit_name=meta["unit_name"],
                description=f"{meta['description']} on FIT IoT-LAB {node_id} at {site}",
                building_name="FIT IoT-LAB",
                building_address=f"{site}, FR",
                floor_name="testbed",
                room_name=node_id,
                ontology_name=feature,
            )
            self._neo4j_written.add(sensor_id)

        # Already published to Discover — nothing more to do.
        if sensor_id in self._published_oids:
            return

        # Only publish DISCOVERY for features that are actively requested.
        # If no request handler is present, or no requests are active yet
        # (continuous mode at startup), publish for all features.
        if self._request_handler is not None:
            active_features = self._request_handler.active_features()
            if active_features and feature not in active_features:
                return  # deferred: DISCOVERY will be sent when this feature is requested

        self._published_oids.add(sensor_id)

        if self._discovery_mode == "mdns":
            logging.info(f"[Publisher] Tracking {sensor_id} (mDNS mode — WoT TD already published)")
            return

        payload = {
            "sensor": {
                "name": meta["sensor_name"],
                "objectId": sensor_id,
                "thing_objectId": thing_id,
                "thing_name": f"FIT IoT-LAB {site.upper()} {node_id}",
                "source": thing_id,
                "unitOfMeasurement_name": meta["unit_name"],
                "description": f"{meta['description']} on FIT IoT-LAB {node_id} at {site}",
                "parentObjectId": thing_id,
            },
            "location": {
                "building": {
                    "name": "FIT IoT-LAB",
                    "address": f"{site}, FR",
                },
                "floor": "testbed",
                "room": node_id,
            },
        }

        topic = os.getenv("TOPIC_DISCOVERY", "fortiss-org.TSMATCH.NDATA.DISCOVERY")
        self._mqtt.publish(topic, json.dumps(payload))
        logging.info(f"[Publisher] Registered {sensor_id} on DISCOVERY")

    def _publish_observation(
        self, sensor_id: str, feature: str, value: float, now_ms: int
    ):
        meta = FEATURE_MAP[feature]
        payload = {
            "sensorId": sensor_id,
            "result": value,
            "name": f"Observation of {meta['sensor_name']}",
            "phenomenonTime": now_ms,
        }
        topic = os.getenv(
            "TOPIC_RAW_OBSERVATION", "fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION"
        )
        self._mqtt.publish(topic, json.dumps(payload))
        logging.debug(f"[Publisher] {sensor_id} → {value} {meta['unit']}")

    def forget_node(self, node_id: str, site: str):
        """
        Remove all sensor registrations for a node (called when experiment ends).
        """
        prefix = self._thing_id(site, node_id)
        to_remove = {s for s in self._registered if s.startswith(prefix)}
        self._registered -= to_remove
        if to_remove:
            logging.info(f"[Publisher] Unregistered {len(to_remove)} sensor(s) for {node_id}")

    def republish_all(self):
        """
        Re-publish DISCOVERY for every registered sensor on RESPONSE_DISCOVERY_ALL.
        Called when the TSMatch dashboard sends a REQUEST_DISCOVERY_ALL broadcast
        (e.g. on reconnect) so late-joining clients can see FIT IoT-LAB sensors.
        """
        if self._discovery_mode == "mdns" or not self._registered:
            return

        resp_topic = os.getenv(
            "TOPIC_RESPONSE_DISCOVERY_ALL",
            "fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL",
        )

        # Only republish sensors whose feature is actively requested (same gate as _ensure_registered).
        active_features: set[str] = set()
        if self._request_handler is not None:
            active_features = self._request_handler.active_features()

        count = 0
        for sensor_id in list(self._published_oids):
            # sensor_id = "urn:fitiot:{site}:{node_id}:{feature_lower}"
            try:
                parts = sensor_id.split(":")
                site = parts[2]
                node_id = parts[3]
                feature_lower = parts[4]
            except IndexError:
                continue

            feature = feature_lower.capitalize()
            if feature not in FEATURE_MAP:
                continue
            if active_features and feature not in active_features:
                continue

            meta = FEATURE_MAP[feature]
            thing_id = self._thing_id(site, node_id)
            payload = {
                "sensor": {
                    "name": meta["sensor_name"],
                    "objectId": sensor_id,
                    "thing_objectId": thing_id,
                    "thing_name": f"FIT IoT-LAB {site.upper()} {node_id}",
                    "source": thing_id,
                    "unitOfMeasurement_name": meta["unit_name"],
                    "description": f"{meta['description']} on FIT IoT-LAB {node_id} at {site}",
                    "parentObjectId": thing_id,
                },
                "location": {
                    "building": {"name": "FIT IoT-LAB", "address": f"{site}, FR"},
                    "floor": "testbed",
                    "room": node_id,
                },
            }
            self._mqtt.publish(resp_topic, json.dumps(payload))
            count += 1

        logging.info(f"[Publisher] Republished {count} sensor(s) on RESPONSE_DISCOVERY_ALL")

    def pre_register_nodes(self, nodes: list, arch: str, site: str):
        """
        Publish DISCOVERY for every node in the experiment immediately,
        without waiting for serial data.  Called by ExperimentManager after
        the node list is known so the Discover page populates right away.

        Also evicts sensor IDs from _published_oids that belong to nodes NOT
        in this experiment, so that if nodes change between experiments the
        new node set gets fresh DISCOVERY messages (rather than being silently
        skipped because the old IDs were already in _published_oids).
        """
        from util.FeatureDetector import features_for_arch
        features = features_for_arch(arch)

        # Build the set of sensor IDs that belong to this experiment.
        current_oids: set[str] = set()
        for node in nodes:
            network_address = node.get("network_address", "")
            node_id = network_address.split(".")[0] if network_address else ""
            if not node_id:
                continue
            for feature in features:
                if feature in FEATURE_MAP:
                    current_oids.add(self._sensor_id(site, node_id, feature))

        # Query Neo4j for ALL fitiot sensors at this site and delete any not in the
        # current experiment. This runs every startup regardless of _published_oids state,
        # so stale entries from previous container runs are cleaned up immediately.
        site_prefix = f"urn:fitiot:{site}:"
        existing_in_neo4j = Neo4jWriter.get_sensor_ids_by_prefix(site_prefix)
        stale_in_neo4j = existing_in_neo4j - current_oids
        if stale_in_neo4j:
            logging.info(
                f"[Publisher] Deleting {len(stale_in_neo4j)} stale sensor(s) from Neo4j (startup cleanup)"
            )
            for sid in stale_in_neo4j:
                Neo4jWriter.delete_sensor(sid)
                self._published_oids.discard(sid)

        # Also evict from _published_oids for sensors that were removed mid-session.
        stale = self._published_oids - current_oids
        if stale:
            self._published_oids -= stale
            logging.info(f"[Publisher] Evicted {len(stale)} stale sensor(s) from published set")

        count = 0
        for node in nodes:
            network_address = node.get("network_address", "")
            node_id = network_address.split(".")[0] if network_address else ""
            if not node_id:
                continue
            for feature in features:
                if feature not in FEATURE_MAP:
                    continue
                sensor_id = self._sensor_id(site, node_id, feature)
                self._ensure_registered(sensor_id, node_id, arch, site, feature)
                count += 1
        if count:
            logging.info(f"[Publisher] Pre-registered {count} sensors from {len(nodes)} nodes")

    def reset(self):
        self._registered.clear()
        self._last_reading_ms = 0
