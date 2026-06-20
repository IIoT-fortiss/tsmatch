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

## Overview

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

## Thing Discovery Modes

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

1. `thing_discovery` advertises the MQTT broker as `_mqtt._tcp` and itself as `_tsdiscovery._tcp` via mDNS/DNS-SD. No new servers are required.
2. An IoT Thing wakes up and queries mDNS for `_mqtt._tcp.local` to discover the broker address dynamically (falls back to `.env` if mDNS times out).
3. The Thing connects to the discovered broker and publishes its W3C WoT Thing Description as a **retained** MQTT message on `tsdiscovery/td/<thing-id>`.
4. `thing_discovery` subscribes to `tsdiscovery/td/+`, receives the TD (immediately, even if it started after the Thing), parses it, and upserts Thing + Sensor nodes in Neo4j.
5. `thing_discovery` then publishes a DISCOVERY message on `TOPIC_DISCOVERY` so the semantic matchmaking engine picks up the new sensor without modification.

Requires: W3C WoT Thing Descriptions in `fitiot_adapter/wot/*.td.json`. The FIT IoT-LAB adapter generates these automatically for each active node.

**To switch modes** — set in both `fitiot_adapter/.env` and `thing_discovery/.env`:
```
DISCOVERY_MODE=mdns   # or coaty
```

---

## Components

### TSMatch Engine

The server-side matchmaking core. Located in [`tsmatch_engine/`](./tsmatch_engine).

#### Semantic Matchmaking (`tsmatch_engine/semantic_matchmaking`)

Matches IoT Thing Descriptions to IoT ontology elements using three interchangeable approaches:

1. **Sentence similarity** — semantic net + corpus statistics (Li et al., 2006).
2. **Word2Vec (CBOW)** — distributed word representations.
3. **K-Means clustering** — cosine distance over Word2Vec vectors.

Triggered by: a DISCOVERY message on `TOPIC_DISCOVERY`, a manual matchmaking trigger, or a new ontology import.

#### Data Aggregation (`tsmatch_engine/data_aggregation`)

Aggregates sensor readings for matched Things and delivers data to the requesting client over MQTT.

**Ontology leaf matching** (new in v6.3.0): before querying Neo4j for sensors, the engine resolves the raw QuantityKind value from the service request to the closest leaf node in the ontology hierarchy. Resolution priority: (1) exact case-insensitive match, (2) filter value is a substring of a leaf name (`"temp"` → `"Temperature"`), (3) leaf name is a substring of the filter value. Falls back to the raw string unchanged if no leaf matches. This means user-submitted abbreviations and synonyms are handled transparently without relying on word2vec at request time.

---

### MQTT Broker (`broker/`)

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

Port 1883 — MQTT (TCP). Port 9001 — MQTT over WebSocket (browser clients).

---

### Neo4j Graph Database (`graphdb/`)

A containerized [Neo4j](https://neo4j.com/) instance that is the single source of truth for all TSMatch state:

- **Thing nodes** — semantic descriptions of discovered IoT sensors.
- **Ontology nodes** — imported ontology elements (e.g., FIESTA-IoT).
- **Service request nodes** — active user requests.
- **Aggregated data nodes** — enriched, grouped sensor results.

Access the Neo4j browser at `http://<host>:7474`.

---

### Thing Discovery (`thing_discovery/`)

Stores IoT Thing descriptions in Neo4j and feeds the semantic matchmaking engine via DISCOVERY messages. Supports two modes (see [Thing Discovery Modes](#thing-discovery-modes) above).

- **Coaty mode** (default): TypeScript Coaty agent using `ThingSensorObservationObserverController`.
- **mDNS mode**: Lightweight Node.js agent; no Coaty stack; direct MQTT + Neo4j.

---

### FIT IoT-LAB Adapter (`fitiot_adapter/`) — *new in v6.0.0*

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

**FIT IoT-LAB aggregation** (new in v6.2.0): when a service request arrives with `location = "FIT-IoT"`, the adapter buffers individual node readings and publishes a single aggregated OBSERVATION (mean value) to `TOPIC_OBSERVATION` — the same topic the data aggregation engine uses. The dashboard Monitor page receives this and displays one card with the mean temperature and the node count. A 12-second cycle timeout ensures that a silent or offline node does not block the aggregate indefinitely.

**Sensor pre-registration** (new in v6.2.0): as soon as an experiment reaches the `Running` state and the node list is known, the adapter publishes DISCOVERY messages for every node+feature combination. The Discover page in the web dashboard is populated immediately, without waiting for the first serial reading.

**Startup Neo4j cleanup** (new in v6.3.0): on every call to `pre_register_nodes`, the adapter queries Neo4j for all `urn:fitiot:<site>:*` sensor nodes and deletes any that are not in the current experiment's node+feature set. This eliminates stale entries left by previous experiments across container restarts, so thing_discovery only returns live sensors when the dashboard sends `REQUEST_DISCOVERY_ALL`.

**Unconditional Neo4j write** (new in v6.3.0): `_ensure_registered` writes sensor metadata to Neo4j as soon as a sensor is first seen, regardless of which features are currently requested. Previously, the write was gated behind the active-features check, which could prevent sensors from being registered if a different feature type was requested at startup time. DISCOVERY publication remains gated — only actively requested features appear in the Discover page.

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

---

### External Service Interface — ESI (`esi/`)

HTTP REST and WebSocket interfaces to TSMatch for external applications.

- REST API based on OpenAPI (port 8080).
- Includes an **Ontology Interface** sub-module for importing OWL ontologies at runtime:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://<host>:8080/ontology
```

---

### TSMatch Web Dashboard (`tsmatch_web_dashboard/`) — *new in v6.0.0*

Browser-based IoT monitoring dashboard. Built with React 18 and Vite 5; connects to the MQTT broker over WebSocket (port 9001).

**Pages:**

| Page | Description |
|---|---|
| **Home** | Broker connection form; one-click IIoT Lab preset; live connection status |
| **Discover** | Real-time grid of discovered sensors; clears stale entries on every reconnect |
| **Services** | Create/delete monitoring requests (Feature of Interest, location, unit, threshold) |
| **Monitor** | Live sensor cards and Recharts line charts (1 h / 24 h / 7 d / All) |
| **Alerts** | Define threshold rules (NL or manual), view fired alert history |

**Monitor improvements** (new in v6.3.0): each aggregated chart card now shows a sensor count badge (`N sensors`) and an expandable sensor list. Individual sensors are labelled by their Thing name. When the dashboard reconnects or the Refresh button is pressed, the device list is reset before `REQUEST_DISCOVERY_ALL` is sent — preventing sensors from previous sessions accumulating in the Discover page.

**FIT IoT-LAB monitoring:** on the Services page, set Location to `FIT-IoT` when creating a request for a feature measured by FIT IoT-LAB nodes (e.g. Temperature). The Monitor page will show a single card with the mean value across all active nodes and the number of sensors that contributed to the aggregate.

Broker settings are persisted in `localStorage`.

---

### TSMatch Android Client (`tsmatch_client/`)

React Native application (v5.0: RN 0.85.3, New Architecture):

- **Home** — broker connection.
- **Discover** — live list of available IoT Things.
- **Describe** — service requirement entry.
- **Updates** — incoming aggregated observations and threshold alerts.

A pre-built APK is in `tsmatch_client/android/app/build/outputs/apk/release`.

---

### Service Registry (`service_registry/`)

Lightweight HTTP server hosting service descriptions in OWL and WSDL formats.

---

### Connectors (`connectors/`)

#### TSMatch Connector (`connectors/tsmatch_connector/`)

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

## How to Run TSMatch

### Prerequisites

| Dependency | Version | Purpose |
|---|---|---|
| Docker | latest | Container orchestration |
| Node.js | 18+ | React Native / JS runtime |
| Python | 3.12 | TSMatch engine scripts |
| Java JDK | 17 | Android build toolchain |

### Deploy TSMatch Engine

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

### Deploy FIT IoT-LAB Adapter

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

### Flash FIT IoT-LAB Firmware

```bash
# Flash pre-built ELF onto experiment nodes (skip-build uses existing binary)
python3 fitiot_adapter/tools/flash_nodes.py \
  --exp-id <ID> \
  --skip-build /senslab/users/csofia/tsmatch_firmware/bin/iotlab-m3/tsmatch_sensor.elf

# Or build fresh on the remote frontend (requires RIOT-OS clone):
python3 fitiot_adapter/tools/flash_nodes.py --exp-id <ID>
```

Wait 40–60 seconds after flashing for the serial proxy to restart.

### Run TSMatch Web Dashboard

```bash
cd tsmatch_web_dashboard
npm install
npm run dev       # http://localhost:5173
```

On the **Home** page: enter broker address `192.168.178.54`, port `9001` (WebSocket), credentials `tsmatchdemouser / tsmatchdemouser`, and click Connect.

---

## Checking the Database

```
http://<host>:7474
```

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

---

## Quick Troubleshooting

| Issue | Fix |
|---|---|
| Web dashboard cannot connect to broker | Check broker is running with `--network host`; use port 9001 (WebSocket) |
| No sensors in Discover page | Sensors are pre-registered on startup. If Discover is empty, check that the experiment reached Running: `docker logs fitiot_adapter \| grep "Pre-registered"` |
| Discover shows stale sensors after restart | v6.3.0: startup cleanup deletes them automatically. On older builds, press **Refresh** on the Discover page to reset the device list and re-trigger discovery. |
| Discover sensor count keeps growing | Fixed in v6.3.0: `RESET_DEVICES` is dispatched on every reconnect and Refresh, clearing the Redux device list before `REQUEST_DISCOVERY_ALL` is sent. |
| Humidity / feature X request returns no data | Check whether the firmware outputs that sensor type: `docker logs fitiot_adapter \| grep "Registered"`. If absent, the M3 hardware does not include that sensor chip (e.g. LPS331AP has Temperature + Pressure; SHT21, needed for Humidity, is not present on all M3 board variants). |
| FIT-IoT Monitor card shows 1 sensor | Delete the request and re-create it with Location = `FIT-IoT` after the adapter restarts. The adapter must receive the new request UUID to start buffering. |
| FIT-IoT aggregate not publishing | Check `docker logs fitiot_adapter \| grep "Aggregate"`. If absent, fewer than 1 node has reported within the 12-second window — verify the serial bridge is connected. |
| Temperature shows –265°C | Re-flash firmware; LPS331AP requires the RIOT `lpsxxx` driver correction |
| serial_aggregator exits immediately | Ensure `tail -f /dev/null \|` prefix is in the SSH command (already fixed in SerialBridge.py) |
| Nodes 95–102 connection refused | Set `IOTLAB_NODE_IDS=m3-103,m3-104,m3-105,m3-106` in `.env` and stop/restart the adapter so it submits a new experiment |
| Serial proxy stuck after container restart | Wait 60 seconds (the enforced reconnect delay) before checking again. If still failing, stop the experiment via the IoT-LAB portal and let the adapter submit a fresh one. |
| Node silent (no serial output after flash) | m3-107 on grenoble is known to boot but produce no serial output. Exclude it from `IOTLAB_NODE_IDS`. |
| mDNS discovery not working | Ensure both thing_discovery and fitiot_adapter use `--network host` |
| mDNS broker not found | Falls back to `BROKER_HOST` in `.env` — check that value is correct |
| App not connecting | Check broker; run `adb reverse tcp:8081 tcp:8081` if Metro not tunnelled |

---

## Demo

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

## Contributing

Please follow the guidelines in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

---

## License

Code and documentation copyright 2025–2026 fortiss GmbH, MIT License. Documentation licensed under CC.

---

## Credits and Acknowledgements

TSMatch has been partially supported by the Horizon Europe project EFPF (GA 825075, 2019–2023) and by the SemComIIoT project (2023–2026).

| Version | Authors |
|---|---|
| v1.0 | Nisrine Bnouhanna, Erkan Karabulut, Jorge de Lima Tostes, Rute C. Sofia |
| v2.0 | Erkan Karabulut, Tiago Rodrigues, Mitula Donga, Mert Sarac, Rute C. Sofia |
| v3.0 | Mehriniso Mangliyeva, Rute C. Sofia |
| v4.0 | Ricardo Lima, Rute C. Sofia |
| v5.0 | Guilherme Carmo, Rute C. Sofia |
| v6.0–6.3 | Rute C. Sofia |
