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
import time

from util.FeatureDetector import FEATURE_MAP, features_for_arch, parse_serial_line


class ObservationPublisher:
    """
    Receives (node_id, data, arch, site) tuples from SerialBridge,
    parses them, and publishes to TSMatch via the shared MQTT client.
    """

    def __init__(self, mqtt_client, serial_format: str = "auto"):
        self._mqtt = mqtt_client
        self._fmt = serial_format
        # Set of sensor objectIds already announced on DISCOVERY
        self._registered: set[str] = set()

    def on_serial_reading(self, node_id: str, data: str, arch: str, site: str):
        """
        Entry point called by SerialBridge for every received line.
        """
        readings = parse_serial_line(data, self._fmt)
        if not readings:
            return

        now_ms = int(time.time() * 1000)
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
        Publish a DISCOVERY message for sensor_id the first time it is seen.
        """
        if sensor_id in self._registered:
            return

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
        self._registered.add(sensor_id)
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

    def reset(self):
        self._registered.clear()
