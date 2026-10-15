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
import warnings

# Suppress TripleDES deprecation warnings from paramiko before it is imported.
# paramiko 3.5 removes 3DES from the default cipher list; the warning is harmless
# but noisy until the cryptography library (≥43) completes the move to .decrepit.
warnings.filterwarnings("ignore", message=".*TripleDES.*")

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
from service.MDNSDiscovery import MDNSDiscovery
from service.WoTTDPublisher import WoTTDPublisher
from service.ControlServer import ControlServer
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
    exp_id_pin = os.getenv("IOTLAB_EXPERIMENT_ID", "").strip()
    exp_id_pin = int(exp_id_pin) if exp_id_pin.isdigit() else None
    mode = os.getenv("IOTLAB_STREAMING_MODE", "continuous").strip().lower()
    discovery_mode = os.getenv("DISCOVERY_MODE", "coaty").strip().lower()
    serial_fmt = os.getenv("IOTLAB_SERIAL_FORMAT", "auto").strip().lower()

    ssh_key = os.getenv("IOTLAB_SSH_KEY", "").strip()

    if not iotlab_user:
        logging.error("IoT-LAB username not found — set IOTLAB_USER in .env or run 'iotlab-auth' to create ~/.iotlabrc")
        sys.exit(1)

    if not iotlab_pass and not ssh_key:
        logging.error(
            "IoT-LAB password not found — run 'iotlab-auth -u <user> -p <pass>' on this machine to create ~/.iotlabrc, "
            "or set IOTLAB_SSH_KEY in .env for key-based SSH auth"
        )
        sys.exit(1)

    if not iotlab_pass:
        logging.warning(
            "[Main] No IoT-LAB password found in ~/.iotlabrc — experiment submission via REST API "
            "will fail. Run 'iotlab-auth' on this machine to fix this."
        )

    logging.info(
        f"[Main] FIT IoT-LAB adapter starting | site={site} arch={arch} "
        f"nodes={num_nodes} mode={mode} discovery={discovery_mode}"
    )

    # ── mDNS broker discovery (mdns mode only) ───────────────────────────────
    mdns_broker_host: str | None = None
    mdns_broker_port: int | None = None
    if discovery_mode == "mdns":
        logging.info("[Main] DISCOVERY_MODE=mdns — querying mDNS for MQTT broker…")
        disc = MDNSDiscovery(timeout=5.0)
        result = disc.find_broker()
        if result:
            mdns_broker_host, mdns_broker_port = result
            logging.info(f"[Main] mDNS broker: {mdns_broker_host}:{mdns_broker_port}")
        else:
            logging.info("[Main] mDNS broker not found — falling back to .env BROKER_HOST")

    # ── build component graph ────────────────────────────────────────────────
    mqtt = MQTTClientService()

    publisher = ObservationPublisher(
        mqtt_client=mqtt,
        serial_format=serial_fmt,
        discovery_mode=discovery_mode,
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
        pinned_exp_id=exp_id_pin,
    )

    request_handler = ServiceRequestHandler(
        experiment_manager=exp_manager,
        arch=arch,
        streaming_mode=mode,
    )

    # wire handlers into MQTT client
    mqtt.request_handler = request_handler
    mqtt.publisher = publisher
    mqtt.experiment_manager = exp_manager

    # wire request_handler into publisher so it can publish FIT-IoT aggregated observations
    publisher.set_request_handler(request_handler)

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

    # ── HTTP control server ───────────────────────────────────────────────────
    ControlServer(exp_manager, publisher).start()

    # ── publish WoT TDs after broker connects (mdns mode) ────────────────────
    if discovery_mode == "mdns":
        wot_publisher = WoTTDPublisher(mqtt)

        def _publish_tds_on_connect():
            import time as _time
            # Wait for MQTT to connect before publishing retained messages
            deadline = _time.monotonic() + 30
            while not mqtt.is_connected and _time.monotonic() < deadline:
                _time.sleep(0.2)
            if mqtt.is_connected:
                wot_publisher.publish_all()
            else:
                logging.error("[Main] Timed out waiting for MQTT — WoT TDs not published")

        td_thread = threading.Thread(target=_publish_tds_on_connect, name="wot-td-pub", daemon=True)
        td_thread.start()

    # ── connect to TSMatch broker (blocks) ───────────────────────────────────
    logging.info("[Main] Connecting to TSMatch MQTT broker…")
    mqtt.connect(host=mdns_broker_host, port=mdns_broker_port)


if __name__ == "__main__":
    main()
