# TSMatch

## Version History

| Version | Highlights | Year |
|---------|-----------|------|
| **v6.3.0** | Discover stale-sensor cleanup, Neo4j write decoupled from DISCOVERY gate, ontology leaf matching for QuantityKind, Monitor sensor list/count per chart | 2026 |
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
2. [How to Use the TSMatch Dashboard](#2-how-to-use-the-tsmatch-dashboard)
   - [2.1 In the fortiss Labs](#21-in-the-fortiss-labs)
   - [2.2 Connecting to Another Environment](#22-connecting-to-another-environment)
3. [How to Run TSMatch in Your Own Machine](#3-how-to-run-tsmatch-in-your-own-machine)
4. [Testing the Components](#4-testing-the-components)
   - [4.1 Test the Database](#41-test-the-database)
   - [4.2 Test the Broker](#42-test-the-broker)
   - [4.3 Test the Dashboard](#43-test-the-dashboard)
5. [Quick Troubleshooting](#5-quick-troubleshooting)
6. [Thing Discovery Modes](#6-thing-discovery-modes)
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

**v6.3.0** fixes the Discover page accumulating stale sensors across adapter restarts. On startup, `pre_register_nodes` now queries Neo4j directly for all `urn:fitiot:<site>:*` sensors and deletes any not in the current experiment — so the Discover count always reflects live nodes. The Neo4j write in `_ensure_registered` was decoupled from the DISCOVERY gate: all sensor types (Temperature, Pressure, Light, Humidity) are now written to Neo4j unconditionally, allowing `data_aggregation` to match any QuantityKind request even before a DISCOVERY message is sent for that feature. The data aggregation engine gained ontology leaf matching: a request for `"temp"` is resolved to `"Temperature"` via case-insensitive substring search over the ontology hierarchy before the Neo4j sensor lookup. The Monitor page now shows a sensor count badge and an expandable sensor list per aggregated chart card.

**v6.2.0** adds FIT IoT-LAB location-aware aggregation: service requests with `location = "FIT-IoT"` receive a single mean OBSERVATION aggregated across all active nodes, with a sensor count reflecting how many nodes contributed. Sensors are now pre-registered on the DISCOVERY topic as soon as an experiment reaches Running state, so the Discover page populates immediately without waiting for the first serial reading. A new `IOTLAB_NODE_IDS` variable lets operators pin experiments to specific, known-good nodes.

**v6.1.0** added a standards-based, zero-configuration discovery path using mDNS/DNS-SD and W3C WoT Thing Descriptions alongside the existing Coaty path. Both paths store Thing data in Neo4j and work with the same engine and clients.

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
| **Service Registry** | `service_registry/` | Hosts service descriptions in OWL and WSDL |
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

**Ontology leaf matching** (new in v6.3.0): before querying Neo4j for sensors, the engine resolves the raw QuantityKind value from the service request to the closest leaf node in the ontology hierarchy. Resolution priority: (1) exact case-insensitive match, (2) filter value is a substring of a leaf name (`"temp"` → `"Temperature"`), (3) leaf name is a substring of the filter value. Falls back to the raw string unchanged if no leaf matches.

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

Stores IoT Thing descriptions in Neo4j and feeds the semantic matchmaking engine via DISCOVERY messages. Supports two modes (see [Thing Discovery Modes](#6-thing-discovery-modes) below).

- **Coaty mode** (default): TypeScript Coaty agent using `ThingSensorObservationObserverController`.
- **mDNS mode**: Lightweight Node.js agent; no Coaty stack; direct MQTT + Neo4j.

#### FIT IoT-LAB Adapter (`fitiot_adapter/`) — *new in v6.0.0*

> **Important:** The `fitiot_adapter` module must be running for any FIT IoT-LAB functionality to work. It connects to a FIT IoT-LAB account (the shared fortiss account when running in the fortiss lab) where active experiments can be tracked and managed. Without it, no FIT IoT-LAB sensors will appear in Discover and no FIT-IoT observations will be delivered.
>
> **Replicating on your own machine?** The fortiss FIT IoT-LAB account is not accessible externally. You will need to register a personal account at [https://www.iot-lab.info](https://www.iot-lab.info), authenticate with `iotlab-auth -u <your-username>`, and update `fitiot_adapter/.env` with your own site and node configuration before starting the adapter.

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

**FIT IoT-LAB aggregation** (new in v6.2.0): when a service request arrives with `location = "FIT-IoT"`, the adapter buffers individual node readings and publishes a single aggregated OBSERVATION (mean value) to `TOPIC_OBSERVATION`. A 12-second cycle timeout ensures that a silent or offline node does not block the aggregate indefinitely.

**Sensor pre-registration** (new in v6.2.0): as soon as an experiment reaches the `Running` state, the adapter publishes DISCOVERY messages for every node+feature combination so the Discover page populates immediately.

**Startup Neo4j cleanup** (new in v6.3.0): on every call to `pre_register_nodes`, the adapter queries Neo4j for all `urn:fitiot:<site>:*` sensor nodes and deletes any not in the current experiment's node+feature set.

**Unconditional Neo4j write** (new in v6.3.0): `_ensure_registered` writes sensor metadata to Neo4j as soon as a sensor is first seen, regardless of which features are currently requested.

**W3C WoT Thing Descriptions** are generated in `fitiot_adapter/wot/` (one `.td.json` per node). In mDNS mode, these are published as retained MQTT messages on startup.

**Operating modes:**

| `IOTLAB_STREAMING_MODE` | Behaviour |
|---|---|
| `continuous` | Start experiment at adapter startup; stream unconditionally |
| `on_demand` | Submit experiment only when a matching SERVICE_REQUEST arrives |

**Key configuration (`fitiot_adapter/.env`):**

| Variable | Description | Default |
|---|---|---|
| `DISCOVERY_MODE` | `coaty` or `mdns` | `coaty` |
| `IOTLAB_USER` | IoT-LAB account username | — |
| `IOTLAB_SSH_KEY` | Path to SSH private key | `~/.ssh/id_iotlab-exp` |
| `IOTLAB_SITE` | Testbed site | `grenoble` |
| `IOTLAB_NODE_ARCH` | Node architecture | `m3` |
| `IOTLAB_NODE_COUNT` | Nodes to reserve when `IOTLAB_NODE_IDS` is empty | `5` |
| `IOTLAB_NODE_IDS` | Comma-separated list of specific node IDs to pin (e.g. `m3-103,m3-104,m3-105,m3-106`). Overrides `IOTLAB_NODE_COUNT`. Avoids broken nodes. | — |
| `IOTLAB_EXPERIMENT_ID` | Pin to a specific experiment (leave empty to auto-select) | — |
| `IOTLAB_STREAMING_MODE` | `continuous` or `on_demand` | `continuous` |
| `BROKER_HOST` | TSMatch MQTT broker address | — |
| `BROKER_PORT` | MQTT broker port | `1883` |

IoT-LAB credentials are read from `~/.iotlabrc` (written by `iotlab-auth`). Never put the IoT-LAB password in `.env`.

**Known infrastructure notes:**
- Nodes m3-95 to m3-102 on grenoble have broken TCP serial proxies (port 20000 always refused). Use `IOTLAB_NODE_IDS` to pin to nodes 103+.
- Avoid rapid container restarts while the serial_aggregator is active: each reconnect attempt can break the one-shot serial proxy. The adapter enforces a 60-second reconnect delay for this reason.
- After firmware flash, the adapter waits `IOTLAB_FIRMWARE_REBOOT_WAIT` seconds (default 120) before starting the serial bridge.
- m3-107 on grenoble is currently silent (firmware boots but produces no serial output). Exclude it from `IOTLAB_NODE_IDS`.

#### External Service Interface — ESI (`esi/`)

HTTP REST and WebSocket interfaces to TSMatch for external applications.

- REST API based on OpenAPI (port 8080).
- Includes an **Ontology Interface** sub-module for importing OWL ontologies at runtime:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://<host>:8080/ontology
```

#### TSMatch Web Dashboard (`tsmatch_web_dashboard/`) — *new in v6.0.0*

Browser-based IoT monitoring dashboard. Built with React 18 and Vite 5; connects to the MQTT broker over WebSocket (port 9001).

| Page | Description |
|---|---|
| **Home** | Broker connection form; one-click IIoT Lab preset; live connection status |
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

## 2. How to Use the TSMatch Dashboard

The TSMatch Web Dashboard connects to the MQTT broker over WebSocket and provides four main pages: **Home** (connection), **Discover** (sensor overview), **Services** (create monitoring requests), and **Monitor** (live charts). Monitor only shows cards for requests you create in Services — sensors are not tracked automatically until you request them.

### 2.1 In the fortiss Labs

Open `http://10.0.32.39:5178` in a browser. You must be connected to the fortiss internal network. If you prefer to use a local browser instead, see [Section 3](#3-how-to-run-tsmatch-in-your-own-machine) for installation instructions.

Click **Connect to IIoT Lab** on the Home page. This fills in the broker address and credentials automatically and establishes the connection.

| Page | What to do |
|------|-----------|
| **Discover** | Browse all discovered sensors. Active sensors (pushing live Coaty data) show a green dot; inactive show red. Allow ~5 s after connecting for the discovery response to arrive. |
| **Services** | Create a request for each sensor type you want to monitor. Select a Feature of Interest (Temperature, Humidity, CO₂, Sound, Particulate), an optional location, and an optional alert threshold. |
| **Monitor** | Once a service request exists, the corresponding sensor card appears here with the current value, running min/max, and a time-series chart. For FIT IoT-LAB sensors, set Location to `FIT-IoT` when creating the request to receive the mean across all active nodes. The `fitiot_adapter` must be running — it connects to a FIT IoT-LAB account (fortiss account in the lab; your own account if self-hosting) to manage the experiment. |

### 2.2 Connecting to Another Environment

Fill in the broker form on the Home page manually:

| Field | Value |
|-------|-------|
| Host | your IP |
| Port (WebSocket) | `9001` |
| Username | your username |
| Password | your password |

The dashboard connects over **MQTT over WebSocket** (`ws://host:port/mqtt`). Settings are persisted in `localStorage` and restored on the next visit.

---

## 3. How to Run TSMatch in Your Own Machine

**Prerequisites**

| Dependency | Version | Purpose |
|---|---|---|
| Docker | latest | Container orchestration |
| Node.js | 18+ | React Native / JS runtime |
| Python | 3.12 | TSMatch engine scripts |
| Java JDK | 17 | Android build toolchain |

**Deploy TSMatch Engine**

```bash
git clone https://git.fortiss.org/iiot/iiot_lab/tsmatch.git
cd tsmatch
chmod +x start_tsmatch_locally.sh
./start_tsmatch_locally.sh
```

This starts: broker → graphdb → thing_discovery → semantic_matchmaking → data_aggregation → esi → ontology_interface → service_registry.

```bash
./stop_tsmatch.sh      # stop all containers
docker ps              # verify
```

**Deploy FIT IoT-LAB Adapter**

> **Important:** The `fitiot_adapter` must be running at all times when using FIT IoT-LAB sensors. It connects to a FIT IoT-LAB account — active experiments, node reservations, and serial streams are all managed through this account.
>
> **Replicating on your own machine?** The fortiss FIT IoT-LAB account is not accessible externally. Register a personal account at [https://www.iot-lab.info](https://www.iot-lab.info), install the CLI with `pip install iotlabcli`, then run `iotlab-auth -u <your-username>` on the host to store credentials in `~/.iotlabrc`. Update `IOTLAB_USER`, `IOTLAB_SITE`, and `IOTLAB_NODE_IDS` in `fitiot_adapter/.env` to match your account and experiment before starting the adapter.

**First time on a new fortiss lab machine**

Before starting the adapter on any new machine inside the fortiss lab, you need to provision the shared account credentials and SSH key. The fortiss FIT IoT-LAB account is **`csofia`**. Ask the IIoT lab team for the password and SSH private key, then run:

```bash
# 1. Install the IoT-LAB CLI (provides iotlab-auth and related tools)
pip install iotlabcli

# 2. Store the FIT IoT-LAB credentials (fortiss account: csofia)
iotlab-auth -u csofia -p <password>
# Creates ~/.iotlabrc — do not commit this file

# 3. Install the SSH key used to reach the FIT IoT-LAB serial frontend
mkdir -p ~/.ssh
cp /path/to/provided/id_iotlab-exp ~/.ssh/id_iotlab-exp
chmod 600 ~/.ssh/id_iotlab-exp

# 4. Verify access
ssh csofia@grenoble.iot-lab.info "echo connected"
```

Once access is confirmed, set `IOTLAB_USER=csofia` in `fitiot_adapter/.env` and proceed with the normal start sequence below.

```bash
cd fitiot_adapter

# Choose discovery mode (edit .env):
#   DISCOVERY_MODE=coaty   (default, requires Coaty on thing_discovery side)
#   DISCOVERY_MODE=mdns    (standards-based, zero Coaty dependency)

chmod +x start_fitiot_adapter.sh
./start_fitiot_adapter.sh

docker logs -f fitiot_adapter
```

IoT-LAB credentials must be in `~/.iotlabrc` (run `iotlab-auth -u <user> -p <password>` on the host).

**Flash FIT IoT-LAB Firmware**

```bash
# Flash pre-built ELF onto experiment nodes (skip-build uses existing binary)
python3 fitiot_adapter/tools/flash_nodes.py \
  --exp-id <ID> \
  --skip-build /senslab/users/csofia/tsmatch_firmware/bin/iotlab-m3/tsmatch_sensor.elf

# Or build fresh on the remote frontend (requires RIOT-OS clone):
python3 fitiot_adapter/tools/flash_nodes.py --exp-id <ID>
```

Wait 40–60 seconds after flashing for the serial proxy to restart.

**Run TSMatch Web Dashboard**

```bash
cd tsmatch_web_dashboard
npm install
npm run dev       # http://localhost:5173
```

On the **Home** page: enter broker address `192.168.178.54`, port `9001` (WebSocket), credentials `tsmatchdemouser / tsmatchdemouser`, and click Connect.

Managed scripts (for background operation):

```bash
bash start_dashboard.sh   # builds and starts on port 4173; writes PID to .dashboard.pid
bash stop_dashboard.sh    # kills the server and removes the PID file
```

---

## 4. Testing the Components

### 4.1 Test the Database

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

Verify that the engine is writing aggregated observations to the database by checking the OBSERVATION topic (the engine publishes results there after each aggregation cycle):

```bash
mosquitto_sub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'fortiss-org.TSMATCH.NDATA.OBSERVATION' -v
```

### 4.2 Test the Broker

Verify that raw sensor data is reaching the broker from the Raspberry Pi nodes:

```bash
mosquitto_sub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'coaty/3/coaty.demonstrator2/+/+' -v
```

You should see a Coaty channel message every ~5 seconds for each active sensor (CO₂, Sound, Nova particulate, Temperature, Humidity).

To verify general broker connectivity:

```bash
mosquitto_pub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'test/ping' -m 'hello'
```

To verify the WebSocket port (used by the browser dashboard):

```bash
mosquitto_sub -h 10.0.32.39 -p 9001 \
  -u tsmatchdemouser -P tsmatchdemouser \
  --protocol-version mqttv311 \
  -t 'test/ping' -v
```

### 4.3 Test the Dashboard

1. Run `bash start_dashboard.sh` and confirm it prints `Dashboard started (PID …)`.
2. Open `http://localhost:4173` in a browser.
3. On the Home page, click **Connect to IIoT Lab** — the status indicator should turn green within a few seconds.
4. Navigate to **Discover** — sensor cards should appear after the discovery response arrives (allow ~5 s).
5. Open the browser DevTools console and check for `[MQTT IN]` and `[DISCOVERY]` log lines to confirm messages are being received.

---

## 5. Quick Troubleshooting

| Issue | Fix |
|---|---|
| Web dashboard cannot connect to broker | Check broker is running with `--network host`; use port 9001 (WebSocket) |
| No sensors in Discover page | Sensors are pre-registered on startup. If Discover is empty, check that the experiment reached Running: `docker logs fitiot_adapter \| grep "Pre-registered"`. If the dashboard just reconnected, sensors reappear within a few seconds once the adapter re-broadcasts them — press **Refresh** if they don't. |
| FIT IoT-LAB sensors in Discover but all red | Nodes are registered but not sending serial data. The adapter auto-reconnects the serial bridge after 5 minutes of silence. Check experiment status in the IoT-LAB portal; if nodes are Running you can also restart the adapter. |
| Discover shows stale sensors after restart | v6.3.0: startup cleanup deletes them automatically. On older builds, press **Refresh** on the Discover page to reset the device list and re-trigger discovery. |
| Discover sensor count keeps growing | Fixed in v6.3.0: `RESET_DEVICES` is dispatched on every reconnect and Refresh, clearing the Redux device list before `REQUEST_DISCOVERY_ALL` is sent. |
| Dashboard won't stop | If `stop_dashboard.sh` reports "not running" but the page is still accessible, the PID file is stale. Run `pkill -f "vite preview"`. |
| Services page crashes on load | Corrupted data in `localStorage`. Open the browser DevTools console and run `localStorage.clear()`, then reload. |
| Monitor shows no cards | Monitor only shows cards for requests created via Services. Go to Services and create requests for the sensors you want to monitor. |
| Temperature / Humidity show 0 | The DHT22 sensor returns `result: 0` when it cannot read (CRC error or disconnected cable). Check that the sensor is physically connected to the Raspberry Pi GPIO header. |
| Humidity / feature X request returns no data | Check whether the firmware outputs that sensor type: `docker logs fitiot_adapter \| grep "Registered"`. If absent, the M3 hardware does not include that sensor chip. |
| FIT-IoT Monitor card shows 1 sensor | Delete the request and re-create it with Location = `FIT-IoT` after the adapter restarts. |
| FIT-IoT aggregate not publishing | Check `docker logs fitiot_adapter \| grep "Aggregate"`. If absent, fewer than 1 node has reported within the 12-second window — verify the serial bridge is connected. |
| Temperature shows –265°C | Re-flash firmware; LPS331AP requires the RIOT `lpsxxx` driver correction. |
| serial_aggregator exits immediately | Ensure `tail -f /dev/null \|` prefix is in the SSH command (already fixed in SerialBridge.py). |
| Nodes 95–102 connection refused | Set `IOTLAB_NODE_IDS=m3-103,m3-104,m3-105,m3-106` in `.env` and restart the adapter. |
| Serial proxy stuck after container restart | Wait 60 seconds (enforced reconnect delay). If still failing, stop the experiment via the IoT-LAB portal and let the adapter submit a fresh one. |
| Node silent after flash | m3-107 on grenoble boots but produces no serial output. Exclude it from `IOTLAB_NODE_IDS`. |
| mDNS discovery not working | Ensure both thing_discovery and fitiot_adapter use `--network host`. |
| mDNS broker not found | Falls back to `BROKER_HOST` in `.env` — check that value is correct. |
| App not connecting | Check broker; run `adb reverse tcp:8081 tcp:8081` if Metro not tunnelled. |

---

## 6. Thing Discovery Modes

TSMatch supports two discovery transports, selected at runtime via `DISCOVERY_MODE` in each component's `.env`. Both produce the same outcome: sensor descriptions stored in Neo4j and DISCOVERY messages on the MQTT bus for the semantic matchmaking engine.

### DISCOVERY_MODE=coaty (default)

```
IoT Thing  ──Coaty/MQTT──►  thing_discovery  ──Neo4j──►  engine
```

Things advertise themselves using the [Coaty](https://coaty.io) framework. The `thing_discovery` Coaty agent receives sensor advertisements, stores Thing and Sensor nodes in Neo4j, and publishes DISCOVERY messages for the semantic matchmaking engine.

Requires: Coaty-capable Things (e.g. Raspberry Pi thing, TSMatch connector).

### DISCOVERY_MODE=mdns

```
thing_discovery  ──mDNS──►  _mqtt._tcp, _tsdiscovery._tcp
                                        │
IoT Thing  ─mDNS query──►  finds broker │
           ─MQTT retain──►  tsdiscovery/td/<id>  ──►  thing_discovery  ──Neo4j──►  engine
```

1. `thing_discovery` advertises the MQTT broker as `_mqtt._tcp` and itself as `_tsdiscovery._tcp` via mDNS/DNS-SD.
2. An IoT Thing wakes up and queries mDNS for `_mqtt._tcp.local` to discover the broker address dynamically (falls back to `.env` if mDNS times out).
3. The Thing connects to the discovered broker and publishes its W3C WoT Thing Description as a **retained** MQTT message on `tsdiscovery/td/<thing-id>`.
4. `thing_discovery` subscribes to `tsdiscovery/td/+`, receives the TD, parses it, and upserts Thing + Sensor nodes in Neo4j.
5. `thing_discovery` then publishes a DISCOVERY message on `TOPIC_DISCOVERY` so the semantic matchmaking engine picks up the new sensor without modification.

Requires: W3C WoT Thing Descriptions in `fitiot_adapter/wot/*.td.json`. The FIT IoT-LAB adapter generates these automatically for each active node.

**To switch modes** — set in both `fitiot_adapter/.env` and `thing_discovery/.env`:
```
DISCOVERY_MODE=mdns   # or coaty
```

---

## 7. Demo

A recorded walkthrough of the live system is available at [`demo/output/tsmatch_demo.mp4`](./demo/output/tsmatch_demo.mp4).

The video covers:
1. **Home** — connecting to the fortiss IIoT Lab broker over WebSocket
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

TSMatch has been partially supported by the Horizon Europe project EFPF (GA 825075, 2019–2023) and by the SemComIIoT project (2023–2026).

| Version | Authors |
|---|---|
| v1.0 | Nisrine Bnouhanna, Erkan Karabulut, Jorge de Lima Tostes, Rute C. Sofia |
| v2.0 | Erkan Karabulut, Tiago Rodrigues, Mitula Donga, Mert Sarac, Rute C. Sofia |
| v3.0 | Mehriniso Mangliyeva, Rute C. Sofia |
| v4.0 | Ricardo Lima, Rute C. Sofia |
| v5.0 | Guilherme Carmo, Rute C. Sofia |
| v6.0–6.3 | Rute C. Sofia |
