"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
Publishes W3C WoT Thing Descriptions as retained MQTT messages (DISCOVERY_MODE=mdns).

Topic pattern:  tsdiscovery/td/<thing-id-escaped>
Retain flag:    True — Thing Discovery receives the TD immediately on subscribe,
                even if it started after the fitiot_adapter.

Thing Discovery (thing_discovery service) subscribes to tsdiscovery/td/+,
parses incoming WoT TDs, and writes Thing + Sensor nodes to Neo4j.
"""

import json
import logging
from pathlib import Path

TOPIC_PREFIX = "tsdiscovery/td"


class WoTTDPublisher:
    """Loads WoT TDs from the wot/ directory and publishes them retained via MQTT."""

    def __init__(self, mqtt_client, wot_dir: str | None = None):
        self._mqtt = mqtt_client
        if wot_dir is None:
            # wot/ sits at the adapter root (/code/wot/ in Docker)
            base = Path(__file__).resolve().parent.parent.parent
            wot_dir = str(base / "wot")
        self._wot_dir = Path(wot_dir)

    def publish_all(self):
        """
        Publish every *.td.json in wot/ as a retained MQTT message.
        Thing Discovery will receive them upon subscribing to tsdiscovery/td/+.
        """
        if not self._wot_dir.is_dir():
            logging.warning(f"[WoTTD] wot/ directory not found at {self._wot_dir} — skipping")
            return

        published = 0
        for td_file in sorted(self._wot_dir.glob("*.td.json")):
            try:
                td = json.loads(td_file.read_text(encoding="utf-8"))
                thing_id = td.get("id", td_file.stem)
                topic = f"{TOPIC_PREFIX}/{_escape(thing_id)}"
                self._mqtt.publish_retained(topic, json.dumps(td))
                logging.info(f"[WoTTD] Published retained TD: {thing_id} → {topic}")
                published += 1
            except Exception as exc:
                logging.error(f"[WoTTD] Failed to publish {td_file.name}: {exc}")

        logging.info(f"[WoTTD] {published} Thing Description(s) published")


def _escape(thing_id: str) -> str:
    """Replace characters invalid in MQTT topic segments with '_'."""
    return thing_id.replace(":", "_").replace("/", "_").strip("_")
