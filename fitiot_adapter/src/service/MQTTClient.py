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

        # Set externally by ExperimentManager before connect() is called
        self.request_handler: ServiceRequestHandler | None = None

    def connect(self):
        """Connect to the broker and block in loop_forever()."""
        host = os.getenv("BROKER_HOST")
        port = int(os.getenv("BROKER_PORT", "1883"))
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
        logging.info("[MQTT] Subscribed to SERVICE_REQUEST and DELETE_REQUEST")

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

        if topic == sr_topic:
            logging.info(f"[MQTT] SERVICE_REQUEST: {json.dumps(payload)[:120]}")
            if self.request_handler:
                self.request_handler.service_request_received(payload)
        elif topic == del_topic:
            logging.info(f"[MQTT] DELETE_REQUEST: {json.dumps(payload)[:120]}")
            if self.request_handler:
                self.request_handler.delete_request_received(payload)

    def _on_disconnect(self, client, userdata, rc):
        self.is_connected = False
        logging.warning(f"[MQTT] Disconnected from broker (rc={rc})")
