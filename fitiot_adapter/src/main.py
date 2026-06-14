"""
Copyright (C) 2026 fortiss GmbH
@author Rute C. Sofia – sofia@fortiss.org
@version 1.0
FIT IoT-LAB adapter entry point.

Wires together:
  FITIoTClient        → REST API to IoT-LAB
  ExperimentManager   → experiment lifecycle + serial bridge restart
  ObservationPublisher→ DISCOVERY + RAW_OBSERVATION to TSMatch broker
  ServiceRequestHandler → watches SERVICE_REQUEST for on_demand mode
  MQTTClientService   → TSMatch MQTT broker transport (blocks in loop_forever)
"""

import logging
import sys
import threading

import dotenv

dotenv.load_dotenv()

import os

logging.basicConfig(
    stream=sys.stdout,
    format="%(asctime)s %(levelname)-8s %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    level=logging.INFO,
)

from service.FITIoTClient import FITIoTClient
from service.ExperimentManager import ExperimentManager
from service.MQTTClient import MQTTClientService
from handler.ObservationPublisher import ObservationPublisher
from handler.ServiceRequestHandler import ServiceRequestHandler
from util.IotlabAuth import read_iotlabrc


def main():
    # ── configuration ────────────────────────────────────────────────────────
    iotlab_user = os.getenv("IOTLAB_USER", "")
    iotlab_pass = os.getenv("IOTLAB_PASSWORD", "")
    site = os.getenv("IOTLAB_SITE", "grenoble")

    # Fall back to ~/.iotlabrc if password not in env (preferred — keeps secrets out of .env)
    if not iotlab_pass:
        rc_user, rc_pass = read_iotlabrc()
        if rc_pass:
            iotlab_pass = rc_pass
        if not iotlab_user and rc_user:
            iotlab_user = rc_user
    arch = os.getenv("IOTLAB_NODE_ARCH", "m3")
    num_nodes = int(os.getenv("IOTLAB_NODE_COUNT", "5"))
    duration = int(os.getenv("IOTLAB_EXPERIMENT_DURATION", "120"))
    exp_name = os.getenv("IOTLAB_EXPERIMENT_NAME", "tsmatch-bridge")
    mode = os.getenv("IOTLAB_STREAMING_MODE", "continuous").strip().lower()
    serial_fmt = os.getenv("IOTLAB_SERIAL_FORMAT", "auto").strip().lower()

    ssh_key = os.getenv("IOTLAB_SSH_KEY", "").strip()

    if not iotlab_user:
        logging.error("IOTLAB_USER must be set in .env — exiting")
        sys.exit(1)

    if not iotlab_pass and not ssh_key:
        logging.error(
            "Either IOTLAB_PASSWORD or IOTLAB_SSH_KEY must be set in .env — exiting"
        )
        sys.exit(1)

    if not iotlab_pass:
        logging.warning(
            "[Main] IOTLAB_PASSWORD is empty — experiment submission via REST API "
            "will fail. Set IOTLAB_PASSWORD if you need to submit new experiments."
        )

    logging.info(
        f"[Main] FIT IoT-LAB adapter starting | site={site} arch={arch} "
        f"nodes={num_nodes} mode={mode}"
    )

    # ── build component graph ────────────────────────────────────────────────
    mqtt = MQTTClientService()

    publisher = ObservationPublisher(
        mqtt_client=mqtt,
        serial_format=serial_fmt,
    )

    fitiot = FITIoTClient(username=iotlab_user, password=iotlab_pass)

    exp_manager = ExperimentManager(
        fitiot_client=fitiot,
        publisher=publisher,
        site=site,
        arch=arch,
        num_nodes=num_nodes,
        duration_minutes=duration,
        experiment_name=exp_name,
        streaming_mode=mode,
    )

    request_handler = ServiceRequestHandler(
        experiment_manager=exp_manager,
        arch=arch,
        streaming_mode=mode,
    )

    # wire handler into MQTT client
    mqtt.request_handler = request_handler

    # ── start experiment (continuous mode) ───────────────────────────────────
    if mode == "continuous":
        logging.info("[Main] Continuous mode — starting experiment before MQTT loop")
        init_thread = threading.Thread(
            target=exp_manager.ensure_experiment_running,
            name="exp-init",
            daemon=True,
        )
        init_thread.start()
    else:
        logging.info("[Main] On-demand mode — experiment will start when a matching SERVICE_REQUEST arrives")

    # Start watchdog regardless of mode
    exp_manager.start_watchdog()

    # ── connect to TSMatch broker (blocks) ───────────────────────────────────
    logging.info("[Main] Connecting to TSMatch MQTT broker…")
    mqtt.connect()


if __name__ == "__main__":
    main()
