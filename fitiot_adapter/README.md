# TSMatch FIT IoT-LAB Adapter

Bridges [FIT IoT-LAB](https://www.iot-lab.info) testbed sensors into the TSMatch
ecosystem.  The adapter runs on the same device as the TSMatch engine (10.0.32.39),
manages an IoT-LAB experiment via the REST API, streams sensor readings over SSH
from the serial aggregator, and re-publishes them as standard `RAW_OBSERVATION`
and `DISCOVERY` messages so the TSMatch engine handles them without modification.

## Prerequisites

- Docker installed on the deployment device
- A FIT IoT-LAB account (register at [iot-lab.info](https://www.iot-lab.info))
- Network access from 10.0.32.39 to `*.iot-lab.info` on port 22 and 443

## Configuration

Edit `.env` before building:

| Variable | Description | Default |
|---|---|---|
| `IOTLAB_USER` | IoT-LAB login (your email) | — |
| `IOTLAB_PASSWORD` | IoT-LAB password | — |
| `IOTLAB_SSH_KEY` | Path to SSH private key (optional) | — |
| `IOTLAB_SITE` | IoT-LAB site: `grenoble`, `saclay`, `strasbourg`, `lille` … | `grenoble` |
| `IOTLAB_NODE_ARCH` | Node architecture: `m3`, `a8-m3` | `m3` |
| `IOTLAB_NODE_COUNT` | Number of nodes to reserve | `5` |
| `IOTLAB_EXPERIMENT_DURATION` | Wall-time in minutes | `120` |
| `IOTLAB_STREAMING_MODE` | `continuous` or `on_demand` | `continuous` |
| `IOTLAB_FEATURES` | Comma-separated features to stream | `Temperature,Humidity,Pressure,Light` |
| `IOTLAB_SERIAL_FORMAT` | Firmware output format: `json`, `riot_shell`, `csv`, `auto` | `auto` |
| `BROKER_HOST` | TSMatch MQTT broker address | `10.0.32.39` |

## How to run

```bash
chmod +x start_fitiot_adapter.sh
./start_fitiot_adapter.sh
```

To stop:

```bash
./stop_fitiot_adapter.sh
```

View logs:

```bash
docker logs -f fitiot_adapter
```

## How it works

### Startup (continuous mode)

1. Adapter connects to IoT-LAB REST API and checks for a running experiment
   owned by the configured account with the matching name prefix.
2. If none exists, it submits a new experiment (site, arch, node count, duration).
3. Once the experiment reaches `Running` state, it opens an SSH session to
   `<site>.iot-lab.info` and runs `serial_aggregator -i <exp_id>`.
4. Every line from the serial aggregator is parsed and published to the TSMatch
   broker.

### Runtime

For each serial line `<timestamp>;<node_id>;<data>`:

1. **Parse** — detects temperature / humidity / pressure / light values from
   JSON, RIOT shell output, or CSV format (configurable via `IOTLAB_SERIAL_FORMAT`).
2. **Register** — on first reading from a sensor, publishes a `DISCOVERY` message
   so the semantic matchmaking engine stores the node in Neo4j and links it to
   the ontology.
3. **Publish** — publishes a `RAW_OBSERVATION` message; the data aggregation
   engine aggregates it and forwards it to any matching service request.

### On-demand mode

In `on_demand` mode the adapter only submits an experiment when a
`SERVICE_REQUEST` message arrives for a feature available on FIT-IoT nodes
(Temperature, Humidity, Pressure, Light).  The experiment is stopped when all
matching requests are deleted.

### Firmware requirements

The adapter expects nodes to print sensor values on their serial port.  The
`IOTLAB_SERIAL_FORMAT` setting controls how lines are interpreted.  The
`auto` mode tries the following formats in order:

1. **JSON** — `{"temperature": 23.5, "humidity": 65}`
2. **RIOT shell** — `Temperature: 23.50 °C` / `Relative humidity: 65 %`
3. **CSV** — `23.5,65` (columns assumed: Temperature, Humidity, Pressure, Light)

A minimal RIOT OS firmware that prints JSON once per second is sufficient.

## Architecture context

```
FIT IoT-LAB                   fitiot_adapter (this)          TSMatch Engine
─────────────────             ─────────────────────          ──────────────
IoT-LAB REST API  ←──────────── FITIoTClient                 (unchanged)
                                 ExperimentManager
<site>.iot-lab.info:22 ──SSH──► SerialBridge
  serial_aggregator                     │
  m3-1 … m3-N                          ▼
                                ObservationPublisher ──MQTT──► data_aggregation
                                                    ──MQTT──► semantic_matchmaking
```

No changes are required to any other TSMatch module.
