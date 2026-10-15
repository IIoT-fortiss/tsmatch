# TSMatch

## Version History

| Version | Highlights | Year |
|---------|-----------|------|
| **v6.3.0** | Stale-sensor cleanup on restart, Neo4j write decoupled from DISCOVERY gate, ontology leaf matching for QuantityKind, Monitor sensor list/count per chart | 2026 |
| v6.2.0 | FIT IoT-LAB location-aware aggregation, sensor pre-registration, specific node pinning | 2026 |
| v6.1.0 | mDNS/WoT TD discovery path, dual DISCOVERY_MODE, WoT Thing Descriptions for FIT IoT-LAB | 2026 |
| v6.0.0 | Web Dashboard (React + Vite), FIT IoT-LAB adapter, real-time monitoring | 2026 |
| v5.0 | React Native 0.85.3, New Architecture, Android API 36 | 2026 |
| v4.0 | Improved Android client, bug fixes, usability improvements | 2025 |
| v3.0 | NLP integration in matchmaking | 2024 |
| v2.0 | ML-based (Word2Vec + K-Means) matchmaking approach | 2023 |
| v1.0 | Semantic similarity matchmaking | 2022 |

---

## Table of Contents

1. [Overview](#1-overview)
   - [1.1 Components](#11-components)
2. [Getting Started](#2-getting-started)
   - [2.1 Prerequisites](#21-prerequisites)
   - [2.2 Running TSMatch](#22-running-tsmatch)
   - [2.3 Running the Web Dashboard](#23-running-the-web-dashboard)
   - [2.4 FIT IoT-LAB Adapter](#24-fit-iot-lab-adapter)
3. [Using the Dashboard](#3-using-the-dashboard)
4. [Thing Discovery Modes](#4-thing-discovery-modes)
5. [Testing the Components](#5-testing-the-components)
6. [Troubleshooting](#6-troubleshooting)
7. [Demo](#7-demo)
8. [Contributing](#8-contributing)
9. [License](#9-license)
10. [Credits and Acknowledgements](#10-credits-and-acknowledgements)

---

## 1. Overview

TSMatch is a fortiss middleware that automates semantic matchmaking between IoT data sources (Things) and IoT services. Its main goal is to automate data exchange between IoT sources and services while satisfying the service requirements.

Following a client-server design, TSMatch:

1. Discovers IoT Things and stores their semantic descriptions in a graph database.
2. Receives service requests from clients (mobile app or web dashboard).
3. Matches Things to requests using semantic similarity and ML approaches.
4. Aggregates sensor data and delivers it to the requesting client in real time.

<div align="center">
<img src="./architecture.png" alt="TSMatch Architecture">
</div>

For a full technical description, refer to the [Documentation](./Documentation) directory.

---

### 1.1 Components

| Component | Directory | Description |
|-----------|-----------|-------------|
| **MQTT Broker** | `broker/` | Mosquitto broker; all system components communicate through it. Port 1883 (TCP), 9001 (WebSocket) |
| **Neo4j Graph Database** | `graphdb/` | Stores Things, ontology nodes, service requests, and aggregated data |
| **Thing Discovery** | `thing_discovery/` | Receives sensor advertisements (Coaty or mDNS/WoT), writes to Neo4j, triggers semantic matchmaking |
| **Semantic Matchmaking** | `tsmatch_engine/semantic_matchmaking/` | Matches Thing Descriptions to ontology elements |
| **Data Aggregation** | `tsmatch_engine/data_aggregation/` | Aggregates sensor readings for matched Things and delivers data to clients |
| **FIT IoT-LAB Adapter** | `fitiot_adapter/` | Bridges the FIT IoT-LAB remote testbed into TSMatch |
| **ESI** | `esi/` | HTTP REST and WebSocket interface to TSMatch for external applications |
| **Web Dashboard** | `tsmatch_web_dashboard/` | Browser-based monitoring dashboard (React 18 + Vite 5, WebSocket MQTT) |
| **Android Client** | `tsmatch_client/` | React Native mobile client |
| **Service Registry** | `service_registry/` | Hosts service descriptions in OWL and WSDL formats |
| **Connectors** | `connectors/` | npm package wrapping the TSMatch MQTT protocol |

#### TSMatch Engine

The server-side matchmaking core. Located in [`tsmatch_engine/`](./tsmatch_engine).

**Semantic Matchmaking (`tsmatch_engine/semantic_matchmaking`)**

Matches IoT Thing Descriptions to IoT ontology elements using three interchangeable approaches:

1. **Sentence similarity** — semantic net + corpus statistics (Li et al., 2006).
2. **Word2Vec (CBOW)** — distributed word representations.
3. **K-Means clustering** — cosine distance over Word2Vec vectors.

Triggered by: a DISCOVERY message on `TOPIC_DISCOVERY`, a manual matchmaking trigger, or a new ontology import.

**Data Aggregation (`tsmatch_engine/data_aggregation`)**

Aggregates sensor readings for matched Things and delivers data to the requesting client over MQTT.

**Ontology leaf matching** (v6.3.0+): before querying Neo4j for sensors, the engine resolves the raw QuantityKind value from the service request to the closest leaf node in the ontology hierarchy. Resolution priority: (1) exact case-insensitive match, (2) filter value is a substring of a leaf name (`"temp"` → `"Temperature"`), (3) leaf name is a substring of the filter value. Falls back to the raw string unchanged if no leaf matches.

#### MQTT Broker (`broker/`)

A [Mosquitto](https://mosquitto.org/) broker (Alpine Linux, Docker). All components communicate exclusively through MQTT topics.

Runs with `--network host` so that containers and host processes all reach the same broker IP.

| Topic constant | Topic string |
|---|---|
| `TOPIC_DISCOVERY` | `fortiss-org.TSMATCH.NDATA.DISCOVERY` |
| `TOPIC_DEADVERTIZE` | `fortiss-org.TSMATCH.NDATA.DEADVERTIZE` |
| `TOPIC_SERVICE_REQUEST` | `fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST` |
| `TOPIC_SERVICE_RESPONSE` | `fortiss-org.TSMATCH.NDATA.SERVICE_RESPONSE` |
| `TOPIC_OBSERVATION` | `fortiss-org.TSMATCH.NDATA.OBSERVATION` |
| `TOPIC_RAW_OBSERVATION` | `fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION` |
| `TOPIC_REQUEST_DISCOVERY_ALL` | `fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL` |
| `TOPIC_RESPONSE_DISCOVERY_ALL` | `fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL` |
| `TOPIC_WOT_TD` *(mDNS mode)* | `tsdiscovery/td/<thing-id>` |

#### Neo4j Graph Database (`graphdb/`)

A containerized [Neo4j](https://neo4j.com/) instance that is the single source of truth for all TSMatch state:

- **Thing nodes** — semantic descriptions of discovered IoT sensors.
- **Ontology nodes** — imported ontology elements (e.g., FIESTA-IoT).
- **Service request nodes** — active user requests.
- **Aggregated data nodes** — enriched, grouped sensor results.

Access the Neo4j browser at `http://<host>:7474`.

#### Thing Discovery (`thing_discovery/`)

Stores IoT Thing descriptions in Neo4j and feeds the semantic matchmaking engine via DISCOVERY messages. Supports two modes (see [Thing Discovery Modes](#4-thing-discovery-modes) below).

- **Coaty mode** (default): TypeScript Coaty agent using `ThingSensorObservationObserverController`.
- **mDNS mode**: Lightweight Node.js agent; no Coaty stack; direct MQTT + Neo4j.

#### FIT IoT-LAB Adapter (`fitiot_adapter/`)

Bridges the [FIT IoT-LAB](https://www.iot-lab.info) remote testbed into TSMatch, giving access to real M3 sensor nodes without on-site hardware.

**Architecture:**

```
FIT IoT-LAB                   fitiot_adapter                    TSMatch
─────────────────             ─────────────────                 ──────────────
IoT-LAB REST API  ◄────────── FITIoTClient
                               ExperimentManager
                                 │ (on startup)   ──MQTT──────► DISCOVERY (all nodes, pre-registered)
<site>.iot-lab.info ──SSH──►  SerialBridge
  serial_aggregator                  │
  m3-103 … m3-106                    ▼
                               ObservationPublisher
                                 │  (coaty mode)  ──MQTT──►     thing_discovery (Coaty)
                                 │  (mdns mode)   ──MQTT──►     tsdiscovery/td/+ (WoT TD)
                                 │  (both modes)  ──MQTT──►     RAW_OBSERVATION
                                 └─ (FIT-IoT req) ──MQTT──►     OBSERVATION (mean of N nodes)
```

The adapter connects to the IoT-LAB serial frontend using `ssh -tt` with key-based authentication only — no passwords are handled in code. Authentication is delegated entirely to the SSH client and agent (`~/.ssh/config`, `ssh-agent`).

**Key configuration (`fitiot_adapter/.env`):**

| Variable | Description | Default |
|---|---|---|
| `DISCOVERY_MODE` | `coaty` or `mdns` | `coaty` |
| `IOTLAB_SSH_KEY` | Path to SSH private key | `~/.ssh/id_iotlab-exp` |
| `IOTLAB_SITE` | Testbed site | `grenoble` |
| `IOTLAB_NODE_ARCH` | Node architecture | `m3` |
| `IOTLAB_NODE_COUNT` | Nodes to reserve when `IOTLAB_NODE_IDS` is empty | `5` |
| `IOTLAB_NODE_IDS` | Comma-separated list of specific node IDs to pin (e.g. `m3-103,m3-104,m3-105`). Overrides `IOTLAB_NODE_COUNT`. | — |
| `IOTLAB_EXPERIMENT_ID` | Pin to a specific experiment (leave empty to auto-select) | — |
| `IOTLAB_STREAMING_MODE` | `continuous` or `on_demand` | `continuous` |
| `BROKER_HOST` | TSMatch MQTT broker address | — |
| `BROKER_PORT` | MQTT broker port | `1883` |

IoT-LAB credentials are read from `~/.iotlabrc` on the host, written by `iotlab-auth -u <username>`. The SSH public key must be registered in your IoT-LAB account profile.

**Operating modes:**

| `IOTLAB_STREAMING_MODE` | Behaviour |
|---|---|
| `continuous` | Start experiment at adapter startup; stream unconditionally |
| `on_demand` | Submit experiment only when a matching SERVICE_REQUEST arrives |

#### External Service Interface — ESI (`esi/`)

HTTP REST and WebSocket interfaces to TSMatch for external applications.

- REST API based on OpenAPI (port 8080).
- Includes an **Ontology Interface** sub-module for importing OWL ontologies at runtime:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://<host>:8080/ontology
```

#### TSMatch Web Dashboard (`tsmatch_web_dashboard/`)

Browser-based IoT monitoring dashboard. Built with React 18 and Vite 5; connects to the MQTT broker over WebSocket (port 9001).

| Page | Description |
|---|---|
| **Home** | Broker connection form; live connection status |
| **Discover** | Real-time grid of discovered sensors; active sensors show a green dot, inactive red |
| **Services** | Create/delete monitoring requests (Feature of Interest, location, unit, threshold) |
| **Monitor** | Live sensor cards and Recharts line charts (1 h / 24 h / 7 d / All) |
| **Alerts** | Define threshold rules (NL or manual), view fired alert history |

Broker settings are persisted in `localStorage`.

#### TSMatch Android Client (`tsmatch_client/`)

React Native application (v5.0: RN 0.85.3, New Architecture):

- **Home** — broker connection.
- **Discover** — live list of available IoT Things.
- **Describe** — service requirement entry.
- **Updates** — incoming aggregated observations and threshold alerts.

A pre-built APK is in `tsmatch_client/android/app/build/outputs/apk/release`.

#### Service Registry (`service_registry/`)

Lightweight HTTP server hosting service descriptions in OWL and WSDL formats.

#### Connectors (`connectors/`)

**TSMatch Connector (`connectors/tsmatch_connector/`)**

npm package (`tsmatch-connector`) wrapping the TSMatch MQTT protocol:

```typescript
import TSMatchConnector from "tsmatch-connector";
const connector = new TSMatchConnector(
  { url: "mqtt://localhost:1883", options: { username: "...", password: "..." } },
  (isConnected) => { /* connection callback */ }
);
connector.subscribeThingDiscovery((payload) => console.log(payload));
connector.serviceRequest(requestDescription, responseCallback, observationCallback);
```

---

## 2. Getting Started

### 2.1 Prerequisites

| Dependency | Version | Purpose |
|---|---|---|
| Docker | latest | Container orchestration |
| Node.js | 18+ | Web dashboard / JS runtime |
| Python | 3.12 | TSMatch engine scripts |
| Java JDK | 17 | Android build toolchain |

### 2.2 Running TSMatch

```bash
git clone <repository-url>
cd tsmatch
chmod +x start_tsmatch_locally.sh
./start_tsmatch_locally.sh
```

This starts: broker → graphdb → thing_discovery → semantic_matchmaking → data_aggregation → esi → ontology_interface → service_registry.

```bash
./stop_tsmatch.sh      # stop all containers
docker ps              # verify
```

### 2.3 Running the Web Dashboard

```bash
cd tsmatch_web_dashboard
npm install
npm run dev       # http://localhost:5173
```

On the **Home** page, enter the broker host, port `9001` (WebSocket), and your broker credentials, then click Connect.

Managed scripts for background operation:

```bash
bash start_dashboard.sh   # builds and starts on port 4173; writes PID to .dashboard.pid
bash stop_dashboard.sh    # kills the server and removes the PID file
```

### 2.4 FIT IoT-LAB Adapter

**Requirements:**

- A [FIT IoT-LAB](https://www.iot-lab.info) account (free registration)
- An SSH key pair registered in your IoT-LAB account profile
- Network access to `<site>.iot-lab.info` on ports 22 and 443

**SSH key setup:**

```bash
# Generate a key (skip if you already have one)
ssh-keygen -t ed25519 -f ~/.ssh/id_iotlab-exp -C "iotlab"
```

Register the contents of `~/.ssh/id_iotlab-exp.pub` in your IoT-LAB account under profile → SSH keys.

If the key is passphrase-protected, load it into `ssh-agent` before starting the adapter:

```bash
ssh-add ~/.ssh/id_iotlab-exp
```

**IoT-LAB CLI credentials:**

```bash
pip install iotlabcli
iotlab-auth -u <your-iotlab-username>
# Writes ~/.iotlabrc — do not commit this file
```

**Verify access:**

```bash
ssh <your-iotlab-username>@grenoble.iot-lab.info "echo connected"
```

**Configure and start:**

```bash
cd fitiot_adapter
# Edit .env: set IOTLAB_SSH_KEY, IOTLAB_SITE, IOTLAB_NODE_IDS, BROKER_HOST
chmod +x start_fitiot_adapter.sh
./start_fitiot_adapter.sh
docker logs -f fitiot_adapter
```

**Flash firmware onto experiment nodes:**

```bash
# Use a pre-built ELF
python3 fitiot_adapter/tools/flash_nodes.py \
  --exp-id <ID> \
  --skip-build /path/to/tsmatch_sensor.elf

# Or build fresh on the remote frontend (requires RIOT-OS clone)
python3 fitiot_adapter/tools/flash_nodes.py --exp-id <ID>
```

Wait 40–60 seconds after flashing for the serial proxy to restart.

---

## 3. Using the Dashboard

The TSMatch Web Dashboard connects to the MQTT broker over WebSocket and provides five pages: **Home**, **Discover**, **Services**, **Monitor**, and **Alerts**.

| Page | What to do |
|------|-----------|
| **Discover** | Browse all discovered sensors. Active sensors show a green dot; inactive show red. Allow ~5 s after connecting for the discovery response to arrive. |
| **Services** | Create a request for each sensor type you want to monitor. Select a Feature of Interest (Temperature, Humidity, CO₂, Sound, Particulate), an optional location, and an optional alert threshold. |
| **Monitor** | Once a service request exists, the corresponding sensor card appears here with the current value, running min/max, and a time-series chart. For FIT IoT-LAB sensors, set Location to `FIT-IoT` when creating the request to receive the mean across all active nodes. |
| **Alerts** | Define threshold rules, view fired alert history. |

Monitor only shows cards for requests created in Services — sensors are not tracked automatically until you request them.

---

## 4. Thing Discovery Modes

TSMatch supports two discovery transports, selected at runtime via `DISCOVERY_MODE` in each component's `.env`. Both produce the same outcome: sensor descriptions stored in Neo4j and DISCOVERY messages on the MQTT bus for the semantic matchmaking engine.

### DISCOVERY_MODE=coaty (default)

```
IoT Thing  ──Coaty/MQTT──►  thing_discovery  ──Neo4j──►  engine
```

Things advertise themselves using the [Coaty](https://coaty.io) framework. The `thing_discovery` Coaty agent receives sensor advertisements, stores Thing and Sensor nodes in Neo4j, and publishes DISCOVERY messages for the engine.

Requires: Coaty-capable Things (e.g. Raspberry Pi thing, TSMatch connector).

### DISCOVERY_MODE=mdns

```
thing_discovery  ──mDNS──►  _mqtt._tcp, _tsdiscovery._tcp
                                        │
IoT Thing  ─mDNS query──►  finds broker │
           ─MQTT retain──►  tsdiscovery/td/<id>  ──►  thing_discovery  ──Neo4j──►  engine
```

1. `thing_discovery` advertises the MQTT broker as `_mqtt._tcp` and itself as `_tsdiscovery._tcp` via mDNS/DNS-SD.
2. An IoT Thing queries mDNS for `_mqtt._tcp.local` to discover the broker address (falls back to `.env` if mDNS times out).
3. The Thing connects and publishes its W3C WoT Thing Description as a retained MQTT message on `tsdiscovery/td/<thing-id>`.
4. `thing_discovery` receives the TD, parses it, and upserts Thing + Sensor nodes in Neo4j.
5. `thing_discovery` publishes a DISCOVERY message so the engine picks up the new sensor.

Requires: W3C WoT Thing Descriptions in `fitiot_adapter/wot/*.td.json` — generated automatically by the adapter for each active node.

**To switch modes** — set in both `fitiot_adapter/.env` and `thing_discovery/.env`:

```
DISCOVERY_MODE=mdns   # or coaty
```

---

## 5. Testing the Components

### 5.1 Test the Database

Access the Neo4j browser at `http://<host>:7474` to inspect the graph state.

Useful Cypher queries:

```cypher
// All nodes with relationships
MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 50

// Things discovered via mDNS
MATCH (t:Thing {discoveryMode: 'mdns'}) RETURN t

// All sensors attached to a Thing
MATCH (t:Thing)-[:ATTACHED_TO]->(s:Sensor) RETURN t.name, s.name, s.unitOfMeasurement_name
```

Import an ontology:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://<host>:8080/ontology
```

### 5.2 Test the Broker

Verify that the engine is writing aggregated observations:

```bash
mosquitto_sub -h <host> -p 1883 \
  -u <broker-user> -P <broker-password> \
  -t 'fortiss-org.TSMATCH.NDATA.OBSERVATION' -v
```

Verify raw sensor data is reaching the broker:

```bash
mosquitto_sub -h <host> -p 1883 \
  -u <broker-user> -P <broker-password> \
  -t 'coaty/3/coaty.demonstrator2/+/+' -v
```

Verify general broker connectivity:

```bash
mosquitto_pub -h <host> -p 1883 \
  -u <broker-user> -P <broker-password> \
  -t 'test/ping' -m 'hello'
```

Verify the WebSocket port (used by the browser dashboard):

```bash
mosquitto_sub -h <host> -p 9001 \
  -u <broker-user> -P <broker-password> \
  --protocol-version mqttv311 \
  -t 'test/ping' -v
```

### 5.3 Test the Dashboard

1. Run `bash start_dashboard.sh` and confirm it prints `Dashboard started (PID …)`.
2. Open `http://localhost:4173` in a browser.
3. On the Home page, connect to your broker — the status indicator should turn green.
4. Navigate to **Discover** — sensor cards should appear after the discovery response arrives (allow ~5 s).
5. Open browser DevTools and check for `[MQTT IN]` and `[DISCOVERY]` log lines.

---

## 6. Troubleshooting

| Issue | Fix |
|---|---|
| Web dashboard cannot connect to broker | Check broker is running with `--network host`; use port 9001 (WebSocket) |
| No sensors in Discover page | Sensors are pre-registered on startup. Check `docker logs fitiot_adapter \| grep "Pre-registered"`. Press **Refresh** if they don't appear after reconnect. |
| FIT IoT-LAB sensors in Discover but all red | Nodes are registered but not sending serial data. The adapter auto-reconnects after 5 minutes of silence. Check experiment status in the IoT-LAB portal. |
| Discover shows stale sensors after restart | v6.3.0: startup cleanup deletes them automatically. On older builds, press **Refresh** on the Discover page. |
| Discover sensor count keeps growing | Fixed in v6.3.0: `RESET_DEVICES` is dispatched on every reconnect and Refresh. |
| Dashboard won't stop | If `stop_dashboard.sh` reports "not running" but the page is still accessible, the PID file is stale. Run `pkill -f "vite preview"`. |
| Services page crashes on load | Corrupted data in `localStorage`. Run `localStorage.clear()` in the browser DevTools console, then reload. |
| Monitor shows no cards | Monitor only shows cards for requests created in Services. |
| Temperature / Humidity show 0 | The DHT22 sensor returns `result: 0` on CRC error or disconnected cable. Check GPIO wiring. |
| Feature X request returns no data | Check whether the firmware outputs that sensor type: `docker logs fitiot_adapter \| grep "Registered"`. The M3 node may not include that sensor chip. |
| FIT-IoT Monitor card shows 1 sensor | Delete the request and re-create it with Location = `FIT-IoT` after the adapter restarts. |
| FIT-IoT aggregate not publishing | Check `docker logs fitiot_adapter \| grep "Aggregate"`. Verify the serial bridge is connected and at least one node has reported within the 12-second window. |
| Temperature shows –265°C | Re-flash firmware; the LPS331AP requires the RIOT `lpsxxx` driver correction. |
| Serial proxy stuck after container restart | Wait 60 seconds (enforced reconnect delay). If still failing, stop the experiment via the IoT-LAB portal and let the adapter submit a fresh one. |
| SSH auth failure | Ensure the SSH public key is registered in your IoT-LAB account profile. Run `ssh-add ~/.ssh/id_iotlab-exp` if the key is passphrase-protected. |
| mDNS discovery not working | Ensure both `thing_discovery` and `fitiot_adapter` use `--network host`. |
| mDNS broker not found | Falls back to `BROKER_HOST` in `.env` — verify that value is correct. |
| Android app not connecting | Check broker; run `adb reverse tcp:8081 tcp:8081` if Metro is not tunnelled. |

---

## 7. Demo

A recorded walkthrough of the live system is available at [`demo/output/tsmatch_demo.mp4`](./demo/output/tsmatch_demo.mp4).

The video covers:
1. **Home** — connecting to the broker over WebSocket
2. **Discover** — pre-registered FIT IoT-LAB M3 sensors with search filter and detail modal
3. **Services** — NL and manual request creation; `FIT-IoT` location for multi-node aggregation
4. **Monitor** — live sensor cards, per-card sensor count + expandable sensor list, time-range charts
5. **Alerts** — threshold rules and fired alert history

To re-record: `cd demo && ./run_demo.sh` (dashboard and broker must be running; ffmpeg produces the MP4).

See [`HowTos/tsmatch-demo-howto.md`](./HowTos/tsmatch-demo-howto.md) for a step-by-step written guide.

---

## 8. Contributing

Please follow the guidelines in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

---

## 9. License

Code and documentation copyright 2025–2026 fortiss GmbH, MIT License. Documentation licensed under CC.

---

## 10. Credits and Acknowledgements

TSMatch has been partially supported by the Horizon Europe project EFPF (GA 825075, 2019–2023) and by the SemComIIoT project (NSFC-DFG M-0626, 2023–2026).

| Version | Authors |
|---|---|
| v1.0 | Nisrine Bnouhanna, Erkan Karabulut, Jorge de Lima Tostes, Rute C. Sofia |
| v2.0 | Erkan Karabulut, Tiago Rodrigues, Mitula Donga, Mert Sarac, Rute C. Sofia |
| v3.0 | Mehriniso Mangliyeva, Rute C. Sofia |
| v4.0 | Ricardo Lima, Rute C. Sofia |
| v5.0 | Guilherme Carmo, Rute C. Sofia |
| v6.0–6.3 | Rute C. Sofia |
