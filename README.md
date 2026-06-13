# TSMatch

## Version History

| Version | Highlights | Year |
|---------|-----------|------|
| **v6.0.0** | Web Dashboard (React + Vite), FIT IoT-LAB adapter, real-time monitoring | 2026 |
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

**v6.0.0** is the most recent stable release. It introduces the browser-based Web Dashboard and the FIT IoT-LAB adapter, completing the platform across mobile, web, and remote testbed channels.

<div align="center">
<img src="./architecture.png" alt="TSMatch Architecture">
</div>

For a full technical description, refer to the [Documentation](./Documentation) directory, which contains technical reports, scientific papers, demos, and conference talks.

---

## Components

TSMatch is composed of the following modules, each running as an independent Docker container (or as a local process in development).

### TSMatch Engine

The server-side matchmaking core. Located in [`tsmatch_engine/`](./tsmatch_engine).

#### Semantic Matchmaking (`tsmatch_engine/semantic_matchmaking`)

Matches IoT Thing Descriptions (TD) written in any format to IoT ontology elements using three interchangeable approaches:

1. **Sentence similarity** — semantic net + corpus statistics (Li et al., 2006).
2. **Word2Vec (CBOW)** — distributed word representations.
3. **K-Means clustering** — cosine distance over Word2Vec vectors.

Matching is triggered by:
- A TD published on `TOPIC_DISCOVERY`
- A manual trigger on `TOPIC_MATCHMAKING` (re-runs matchmaking for all registered Things)
- Importing a new ontology via the Ontology Interface

Results are stored as edges between ontology elements and sensor nodes in Neo4j.

#### Data Aggregation (`tsmatch_engine/data_aggregation`)

Aggregates sensor readings for matched Things and delivers the data to the requesting client over MQTT.

**Setup phase:**
- Subscribes to MQTT service request and Thing discovery topics.

**Runtime phase (on service request):**
1. Finds sensors matching the ontology elements in the request.
2. Stores sensor-to-request mappings in Neo4j.
3. Aggregates sensor readings and publishes them over MQTT.

**Runtime phase (on new TD):**
1. Checks the new TD against ontology elements.
2. Finds existing service requests that include those elements.
3. Updates Neo4j and in-memory state; adds the new sensor to the aggregation pipeline.

---

### MQTT Broker (`broker/`)

A [Mosquitto](https://mosquitto.org/) broker running on Alpine Linux in Docker. All TSMatch components and clients communicate exclusively through MQTT topics.

| Topic constant | Topic string |
|---|---|
| `DISCOVERY_TOPIC` | `fortiss-org.TSMATCH.NDATA.DISCOVERY` |
| `DEADVERTISE_TOPIC` | `fortiss-org.TSMATCH.NDATA.DEADVERTIZE` |
| `OBSERVATION_REQUEST_TOPIC` | `fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST` |
| `RESPONSE_TOPIC` | `fortiss-org.TSMATCH.NDATA.SERVICE_RESPONSE` |
| `OBSERVATION_TOPIC` | `fortiss-org.TSMATCH.NDATA.OBSERVATION` |
| `RAW_OBSERVATION_TOPIC` | `fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION` |
| `DISCOVERY_ALL_TOPIC` | `fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL` |
| `DISCOVERY_ALL_RESPONSE_TOPIC` | `fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL` |

---

### Neo4j Graph Database (`graphdb/`)

A containerized [Neo4j](https://neo4j.com/) instance that is the single source of truth for all TSMatch state:

- **Thing nodes** — semantic descriptions of discovered IoT sensors.
- **Ontology nodes** — imported ontology elements (e.g., FIESTA-IoT).
- **Service request nodes** — active user requests.
- **Aggregated data nodes** — enriched, grouped sensor results.

Edges encode semantic relationships between Things, ontology elements, and requests.

Access the Neo4j browser at `http://<host>:7474`.

---

### Thing Discovery (`thing_discovery/`)

Discovers IoT Things on the network via [Coaty](https://coaty.io) and stores their descriptions in Neo4j. Acts as the bridge between the physical/virtual sensor layer and the TSMatch engine.

---

### External Service Interface — ESI (`esi/`)

Provides HTTP REST and WebSocket interfaces to TSMatch, enabling external applications to interact with the engine without using MQTT directly.

- REST API based on OpenAPI (port 8080 by default).
- WebSocket server for real-time observation streaming.
- Includes an **Ontology Interface** sub-module for importing OWL ontologies at runtime:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://<host>:8080/ontology
```

---

### Service Registry (`service_registry/`)

A lightweight HTTP server that hosts service descriptions in OWL and WSDL formats. The TSMatch client can browse and select from these predefined environment monitoring service templates when submitting a request.

---

### FIT IoT-LAB Adapter (`fitiot_adapter/`) — *new in v6.0.0*

Bridges the [FIT IoT-LAB](https://www.iot-lab.info) remote testbed into TSMatch. This adapter runs alongside the TSMatch engine and gives access to hundreds of real IoT nodes without any hardware on-site.

**How it works:**

```
FIT IoT-LAB                   fitiot_adapter                TSMatch Engine
─────────────────             ─────────────────             ──────────────
IoT-LAB REST API  ◄────────── FITIoTClient
                               ExperimentManager
<site>.iot-lab.info:22 ─SSH─► SerialBridge
  serial_aggregator                  │
  m3-1 … m3-N                       ▼
                               ObservationPublisher ─MQTT─► data_aggregation
                                                   ─MQTT─► semantic_matchmaking
```

1. Connects to IoT-LAB REST API; submits a new experiment if none is active.
2. Opens an SSH session to the site serial aggregator once the experiment is `Running`.
3. Parses each serial line from sensors (JSON, RIOT shell, or CSV format).
4. Publishes `DISCOVERY` messages on first contact with a node.
5. Publishes `RAW_OBSERVATION` messages for every sensor reading.

**Operating modes:**
- `continuous` — starts the experiment at adapter startup; streams continuously.
- `on_demand` — submits an experiment only when a matching `SERVICE_REQUEST` arrives; stops it when all matching requests are deleted.

**Key configuration (`.env`):**

| Variable | Description | Default |
|---|---|---|
| `IOTLAB_USER` | IoT-LAB account email | — |
| `IOTLAB_PASSWORD` | IoT-LAB password | — |
| `IOTLAB_SITE` | Site: `grenoble`, `saclay`, `strasbourg`, `lille` | `grenoble` |
| `IOTLAB_NODE_ARCH` | Node architecture: `m3`, `a8-m3` | `m3` |
| `IOTLAB_NODE_COUNT` | Number of nodes to reserve | `5` |
| `IOTLAB_EXPERIMENT_DURATION` | Wall-time in minutes | `120` |
| `IOTLAB_STREAMING_MODE` | `continuous` or `on_demand` | `continuous` |
| `IOTLAB_FEATURES` | Comma-separated features | `Temperature,Humidity,Pressure,Light` |
| `BROKER_HOST` | TSMatch MQTT broker address | `10.0.32.39` |

No other TSMatch module requires modification to use this adapter.

---

### TSMatch Web Dashboard (`tsmatch_web_dashboard/`) — *new in v6.0.0*

A browser-based IoT monitoring dashboard that mirrors the TSMatch mobile app. Built with React 18 and Vite 5; connects to the MQTT broker over WebSocket.

**Pages:**

| Page | Description |
|---|---|
| **Home** | Broker connection form; one-click connect to the fortiss IIoT Lab; live connection status |
| **Discover** | Searchable/filterable grid of discovered sensors, updated in real time via MQTT |
| **Services** | Create and delete monitoring requests (Feature of Interest, location, unit, threshold); requests published over MQTT |
| **Monitor** | Real-time sensor cards (current value, running min/max, sensor count); Recharts line chart per sensor; 1 h / 24 h / 7 d / All time ranges; configurable sort order |

**Tech stack:**

| Library | Version | Purpose |
|---|---|---|
| React | 18 | UI |
| Redux + react-redux | 5 / 9 | State management |
| react-router-dom | 6 | Client-side routing |
| mqtt.js | 5 | MQTT over WebSocket |
| recharts | 2 | Sensor charts |
| Vite | 5 | Build tool |

Broker settings are persisted in `localStorage`; no environment file required. Sensor history and chart state survive page refreshes.

---

### TSMatch Android Client (`tsmatch_client/`)

The primary user-facing interface. A React Native application (v5.0: RN 0.85.3, New Architecture) providing:

- **Home** — broker connection and status.
- **Discover** — live list of available IoT Things.
- **Describe** — service requirement entry (Feature of Interest, location, aggregation, conditions).
- **Updates** — incoming aggregated observations and threshold alerts.

A pre-built APK is available under `tsmatch_client/android/app/build/outputs/apk/release`.

---

### Connectors (`connectors/`)

#### TSMatch Connector (`connectors/tsmatch_connector/`)

An npm package (`tsmatch-connector`) that wraps the TSMatch MQTT protocol for use in any Node.js or TypeScript application:

```typescript
import TSMatchConnector from "tsmatch-connector";

const connector = new TSMatchConnector(
  { url: "mqtt://localhost:1883", options: { username: "...", password: "..." } },
  (isConnected) => { /* connection callback */ }
);

connector.subscribeThingDiscovery((payload) => console.log(payload));
connector.serviceRequest(requestDescription, responseCallback, observationCallback);
connector.deleteRequest(deleteRequest);
```

**API:**

| Method | Description |
|---|---|
| `subscribeThingDiscovery(cb)` | Subscribe to sensor discovery events |
| `subscribeThingRemoval(cb)` | Subscribe to sensor removal events |
| `unSubscribeThingDiscovery()` | Unsubscribe from discovery events |
| `unSubscribeThingRemoval()` | Unsubscribe from removal events |
| `requestAllThings(cb)` | Request all currently registered Things |
| `serviceRequest(req, resCb, obsCb)` | Submit a service request |
| `deleteRequest(req)` | Delete a service request |

#### RabbitMQ Connector (`connectors/rabbitmq_connector/`)

Bridges TSMatch to the EFPF data spine (RabbitMQ), enabling integration with the broader EFPF Industrial Internet of Things platform.

---

### IoT Things (`thing/`)

Reference IoT Thing implementations for testing and demonstration:

- **Raspberry Pi** (`thing/raspberry_pi/`) — Python-based Thing that reads physical sensors (temperature, etc.) and publishes observations over MQTT. Currently capped at 20 °C for demo safety; editable in source.
- **Robot** (`thing/robot/`) — Robot-integrated Thing implementation.

---

### Datasets (`dataset/`)

All datasets used in TSMatch development and evaluation:

| Dataset | Description |
|---|---|
| `dataset/ontology/` | Copy of FIESTA-IoT ontology for local testing |
| `dataset/training/` | IoT Thing descriptions used for Word2Vec training |
| `dataset/training_sensors/` | Sensor-specific training subset |
| `dataset/testing/` | IoT Thing descriptions used for evaluation |
| `dataset/testing_cleaned/` | Cleaned version of the testing set |
| `dataset/word2vec/` | Word corpus used to train the Word2Vec model |
| `dataset/training_initial_clusters.json` | Initial K-Means cluster assignments (training) |
| `dataset/training_final_clusters.json` | Final K-Means cluster assignments (training) |
| `dataset/best_initial_clusters.json` | Best initial cluster configuration |
| `dataset/best_final_clusters.json` | Best final cluster configuration |
| `dataset/worst_initial_clusters.json` | Worst initial cluster configuration (baseline) |
| `dataset/worst_final_clusters.json` | Worst final cluster configuration (baseline) |
| `dataset/neo4j_db_snapshot_v1.json` | Neo4j database snapshot — v1 schema |
| `dataset/neo4j_db_snapshot_v2.json` | Neo4j database snapshot — v2 schema |

---

## How to Run TSMatch

### Prerequisites

#### Operating System

- **Ubuntu 20.04 or later** (recommended)

#### System Dependencies

```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl git wget unzip build-essential
```

#### Java JDK 17 (required for Android development)

```bash
sudo apt-get install -y openjdk-17-jdk
java -version
```

> Set `JAVA_HOME` if not automatically configured:
> ```bash
> export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
> export PATH=$PATH:$JAVA_HOME/bin
> ```
> Add these lines to `~/.bashrc` and run `source ~/.bashrc`.

#### Node.js (v18 or later)

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v && npm -v
```

#### Python 3.12

```bash
sudo apt-get install -y python3.12 python3.12-venv python3-pip
python3 --version
```

#### Docker & Docker Compose

```bash
sudo apt-get install -y docker.io
sudo systemctl enable docker && sudo systemctl start docker
sudo usermod -aG docker $USER && newgrp docker
docker --version && docker compose version
```

#### Android Studio (for Android client development)

1. Install via Snap:
```bash
sudo snap install android-studio --classic
```

2. Or install manually from https://developer.android.com/studio, then:
```bash
tar -xzf android-studio-*.tar.gz -C /opt/
/opt/android-studio/bin/studio.sh
```

3. Set Android SDK environment variables (add to `~/.bashrc`):
```bash
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/platform-tools
source ~/.bashrc
```

4. Accept SDK licenses:
```bash
yes | sdkmanager --licenses
```

5. Install KVM for emulator acceleration:
```bash
sudo apt-get install -y qemu-kvm libvirt-daemon-system libvirt-clients bridge-utils
sudo adduser $USER kvm
# Log out and back in
```

6. Install required Android SDK components via SDK Manager:
   - SDK Platform: Android 10 (API 29) or higher
   - Build Tools: 29.0.2 or later
   - NDK (Side by side)
   - Android Emulator
   - Android SDK Platform-Tools

#### React Native CLI

```bash
npm install -g react-native-cli
```

#### Dependencies Summary

| Dependency | Version | Purpose |
|---|---|---|
| Java JDK | 17 | Android build toolchain |
| Node.js | 18+ | React Native / JS runtime |
| Python | 3.12 | TSMatch engine scripts |
| Docker | latest | Container orchestration |
| Android Studio | latest | Android SDK & emulator |
| React Native CLI | latest | Build & run Android client |
| Neo4j | — | Graph database (containerized) |
| Mosquitto (MQTT) | — | Message broker (containerized) |
| Coaty | — | IoT Thing discovery |

---

### Deploy TSMatch Engine

Clone the repository:

```bash
git clone https://git.fortiss.org/iiot/iiot_lab/tsmatch.git
cd tsmatch
```

Configure environment variables:

```bash
nvim .env
```

Default `.env` values:

```bash
NEO4J_HOST=10.0.32.39
NEO4J_PORT=7687
NEO4J_DATABASE=neo4j
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=<password>

BROKER_HOST=10.0.32.39
BROKER_PORT=1883
BROKER_USERNAME=<name>
BROKER_PASSWORD=<password>
```

Start all engine containers:

```bash
chmod +x start_tsmatch_locally.sh
./start_tsmatch_locally.sh
```

This script starts: broker → graphdb → thing_discovery → semantic_matchmaking → data_aggregation → esi → ontology_interface → service_registry.

Stop all containers:

```bash
chmod +x stop_tsmatch.sh
./stop_tsmatch.sh
```

Verify containers are running:

```bash
docker ps
```

**What happens at runtime:**
1. Sensors register in MQTT and are advertised via Coaty (thing_discovery).
2. TSMatch observes registrations and stores Thing descriptions in Neo4j.
3. When the client submits a service request, TSMatch:
   - Stores the request in Neo4j.
   - Selects sensors matching the Feature of Interest.
   - Groups sensors by the aggregation category specified by the user.
   - Creates a linked sensor node in Neo4j.
   - Sends the aggregated value back to the client via MQTT.

---

### Checking the Database

Access the Neo4j browser:

```
http://10.0.32.39:7474
```

Useful Cypher queries:

```cypher
// See all node labels
MATCH (n) RETURN DISTINCT labels(n)

// See all nodes with relationships
MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 50

// Count nodes by type
MATCH (n) RETURN labels(n), count(n)
```

Import an ontology at runtime:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://10.0.32.39:8080/ontology
```

---

### Deploy IoT Things (Raspberry Pi)

Use the synthetic Things in [`thing/raspberry_pi/`](./thing/raspberry_pi):

```bash
cd thing/raspberry_pi
chmod +x start_thing.sh
./start_thing.sh
```

---

### Deploy FIT IoT-LAB Adapter

Configure `.env` in `fitiot_adapter/` with your IoT-LAB credentials, then:

```bash
cd fitiot_adapter
chmod +x start_fitiot_adapter.sh
./start_fitiot_adapter.sh
```

View logs:

```bash
docker logs -f fitiot_adapter
```

---

### Run TSMatch Web Dashboard

```bash
cd tsmatch_web_dashboard
npm install
npm run dev        # development — opens at http://localhost:5173
```

Production build:

```bash
npm run build      # outputs to dist/
npm run preview    # serve the built output locally
```

On the **Home** page, click **Connect to IIoT Lab** for instant connection to the fortiss IIoT Lab, or fill in the broker form manually (host, WebSocket port 9001, credentials).

---

### Run TSMatch Android Client

A pre-built APK is available under `tsmatch_client/android/app/build/outputs/apk/release`.

**Requirements:**
- Minimum SDK: 24 (Android 7.0, required by RN 0.85)
- A file manager app on the smartphone
- "Install unknown apps" must be enabled

**Installation:**
1. Transfer the APK to your phone (USB or direct download).
2. Use a file manager to navigate to the APK and install it.

**Build from source (v5.0 requirements):**

| Component | Version |
|---|---|
| Java | 17 |
| Gradle | 8.9 |
| Android Gradle Plugin | 8.6.0 |
| compileSdkVersion | 36 |
| targetSdkVersion | 36 |
| minSdkVersion | 24 |
| Kotlin | 2.1.0 |
| react-native | 0.85.3 |

```bash
cd tsmatch_client
npm install                              # if this fails: npm install --legacy-peer-deps
npm install react-native-screens@latest --legacy-peer-deps
npm install mqtt --legacy-peer-deps
cd android && ./gradlew --stop && ./gradlew clean && cd ..
npx react-native run-android
```

Check connected devices:

```bash
adb devices
```

> The project uses React Native. Do **not** open it as a plain Android project in Android Studio — use the React Native CLI.

---

## Demo Walkthrough

A step-by-step demo guide is available in [`HowTos/tsmatch-demo-howto.md`](./HowTos/tsmatch-demo-howto.md). It covers:
- Pre-demo setup checklist
- Walking through the Android app screens (Home → Discover → Describe → Updates)
- Triggering a successful and a failed match
- Showing the Neo4j knowledge graph live
- Demonstrating the Web Dashboard engine view

**Quick troubleshooting:**

| Issue | Fix |
|---|---|
| App not connecting to broker | Check MQTT broker is running; run `socat TCP-LISTEN:9001,fork TCP:localhost:9001` if needed |
| No devices in Discover | Restart sensor advertisement; check MQTT discovery topic |
| Match always fails | Verify sensors are registered in Neo4j and advertised on MQTT |
| App crashes on start | Ensure Metro is running (`npx react-native start`) and run `adb reverse tcp:8081 tcp:8081` |

---

## Contributing

Feel free to contribute. Please follow the guidelines in [`CONTRIBUTING.md`](./CONTRIBUTING.md).

---

## License

Code and documentation copyright 2025 fortiss GmbH, under the MIT license.

Documentation is licensed under CC.

---

## Credits and Acknowledgements

TSMatch has been partially supported by the Horizon Europe project EFPF, Grant Agreement 825075 (2019–2023), and by the SemComIIoT project (2023–2026).

**TSMatch v1.0**
- Nisrine Bnouhanna
- Erkan Karabulut
- Jorge de Lima Tostes
- Rute C. Sofia

**TSMatch v2.0**
- Erkan Karabulut
- Tiago Rodrigues
- Mitula Donga
- Mert Sarac
- Rute C. Sofia

**TSMatch v3.0**
- Mehriniso Mangliyeva
- Rute C. Sofia

**TSMatch v4.0**
- Ricardo Lima (RN ~0.65–0.66)
- Rute C. Sofia

**TSMatch v5.0**
- Guilherme Carmo (RN ~0.83)
- Rute C. Sofia

**TSMatch v6.0**
- Rute C. Sofia
