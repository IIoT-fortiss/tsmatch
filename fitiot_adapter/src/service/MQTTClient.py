"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
MQTT client — connects to the TSMatch broker and dispatches incoming messages
to the ServiceRequestHandler.  Mirrors the structure of the data_aggregation
MQTTClient so the adapter integrates uniformly with the rest of the engine.
"""

import json
import logging
import os
import threading

import paho.mqtt.client as paho_mqtt

from handler.ServiceRequestHandler import ServiceRequestHandler
from handler.ObservationPublisher import ObservationPublisher


class MQTTClientService:
    """
    Wraps a paho MQTT client.  The `publisher` and `request_handler` attributes
    are set by ExperimentManager after construction so that this class only
    needs to handle transport and dispatch.
    """

    def __init__(self):
        self._client = paho_mqtt.Client()
        self._client.on_connect = self._on_connect
        self._client.on_message = self._on_message
        self._client.on_disconnect = self._on_disconnect
        self.is_connected = False

        # Set externally before connect() is called
        self.request_handler: ServiceRequestHandler | None = None
        self.publisher: ObservationPublisher | None = None
        self.experiment_manager = None  # ExperimentManager — set in main.py

    def connect(self, host: str | None = None, port: int | None = None):
        """Connect to the broker and block in loop_forever().

        host/port override .env values when supplied (e.g. from mDNS discovery).
        """
        host = host or os.getenv("BROKER_HOST")
        port = port or int(os.getenv("BROKER_PORT", "1883"))
        if not host:
            logging.error("[MQTT] BROKER_HOST is not set")
            return
        user = os.getenv("BROKER_USERNAME")
        pwd = os.getenv("BROKER_PASSWORD")
        if user:
            self._client.username_pw_set(user, pwd)
        logging.info(f"[MQTT] Connecting to {host}:{port}…")
        self._client.connect(host, port)
        self._client.loop_forever()

    def publish(self, topic: str, data: str):
        if self.is_connected:
            self._client.publish(topic, data)
        else:
            logging.warning(f"[MQTT] Not connected — dropping message on {topic}")

    def publish_retained(self, topic: str, data: str):
        """Publish a retained message (used by WoTTDPublisher in mDNS mode)."""
        if self.is_connected:
            self._client.publish(topic, data, retain=True)
        else:
            logging.warning(f"[MQTT] Not connected — dropping retained message on {topic}")

    # ── paho callbacks ────────────────────────────────────────────────────────

    def _on_connect(self, client, userdata, flags, rc):
        if rc != 0:
            logging.error(f"[MQTT] Connection failed, rc={rc}")
            return
        self.is_connected = True
        logging.info("[MQTT] Connected to broker")
        client.subscribe(os.getenv("TOPIC_SERVICE_REQUEST",
                                   "fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST"))
        client.subscribe(os.getenv("TOPIC_DELETE_REQUEST",
                                   "fortiss-org.TSMATCH.NDATA.DELETE_SERVICE_REQUEST"))
        client.subscribe(os.getenv("TOPIC_REQUEST_DISCOVERY_ALL",
                                   "fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL"))
        client.subscribe(os.getenv("TOPIC_FITIOT_COMMAND",
                                   "fortiss-org.TSMATCH.NDATA.FITIOT_COMMAND"))
        logging.info("[MQTT] Subscribed to SERVICE_REQUEST, DELETE_REQUEST, REQUEST_DISCOVERY_ALL, FITIOT_COMMAND")
        # Re-announce all known sensors on (re)connect so a dashboard that is
        # already connected gets the sensor list without having to ask again.
        if self.publisher:
            self.publisher.republish_all()
            self.publisher.publish_status()

    def _on_message(self, client, userdata, msg):
        try:
            payload = json.loads(msg.payload.decode("utf-8"))
        except Exception:
            logging.warning(f"[MQTT] Malformed message on {msg.topic}")
            return

        topic = msg.topic
        sr_topic = os.getenv("TOPIC_SERVICE_REQUEST",
                              "fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST")
        del_topic = os.getenv("TOPIC_DELETE_REQUEST",
                               "fortiss-org.TSMATCH.NDATA.DELETE_SERVICE_REQUEST")
        disc_all_topic = os.getenv("TOPIC_REQUEST_DISCOVERY_ALL",
                                    "fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL")
        cmd_topic = os.getenv("TOPIC_FITIOT_COMMAND",
                               "fortiss-org.TSMATCH.NDATA.FITIOT_COMMAND")

        if topic == sr_topic:
            logging.info(f"[MQTT] SERVICE_REQUEST: {json.dumps(payload)[:120]}")
            if self.request_handler:
                self.request_handler.service_request_received(payload)
        elif topic == del_topic:
            logging.info(f"[MQTT] DELETE_REQUEST: {json.dumps(payload)[:120]}")
            if self.request_handler:
                self.request_handler.delete_request_received(payload)
        elif topic == disc_all_topic:
            logging.info("[MQTT] REQUEST_DISCOVERY_ALL received — republishing registered sensors")
            if self.publisher:
                self.publisher.republish_all()
        elif topic == cmd_topic:
            command = payload.get("command", "")
            logging.info(f"[MQTT] FITIOT_COMMAND received: {command}")
            if command == "start" and self.experiment_manager:
                threading.Thread(
                    target=self.experiment_manager.ensure_experiment_running,
                    name="fitiot-cmd-start",
                    daemon=True,
                ).start()

    def _on_disconnect(self, client, userdata, rc):
        self.is_connected = False
        logging.warning(f"[MQTT] Disconnected from broker (rc={rc})")
