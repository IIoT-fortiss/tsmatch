# TSMatch Web Dashboard

**Version 6.0.0** — © 2025 fortiss GmbH · MIT License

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
6. [MQTT Topics](#6-mqtt-topics)
7. [Project Structure](#7-project-structure)
8. [State Persistence](#8-state-persistence)
9. [Tech Stack](#9-tech-stack)
10. [License](#10-license)

---

## 1. Overview

A browser-based IoT monitoring dashboard that mirrors the TSMatch mobile application. Connect to an MQTT broker, discover sensors, submit service requests, and watch live aggregated observations in real time — all from a standard web browser.

### 1.1 Components

The TSMatch system consists of several cooperating components:

| Component | Description |
|-----------|-------------|
| **MQTT Broker** | Mosquitto broker that relays messages between all system parts (default: `10.0.32.39`, ports `1883` TCP / `9001` WebSocket) |
| **TSMatch Engine** | Backend service that subscribes to service requests, matches them against active sensors, and publishes grouped observations |
| **IoT Sensors** | Physical sensor nodes — Raspberry Pi units publishing via the Coaty protocol, and FIT IoT-LAB nodes publishing raw observations |
| **Web Dashboard** | This React application; connects to the broker over WebSocket, discovers sensors, and visualises live data |

---

## 2. How to Use the TSMatch Dashboard

### 2.1 In the fortiss Labs

Open the dashboard in a browser connected to the fortiss lab network and click **Connect to IIoT Lab** on the Home page. This fills in the broker address and credentials automatically and establishes the MQTT connection.

Once connected, use the four main pages:

| Page | Purpose |
|------|---------|
| **Home** | Manage the broker connection; shows live connection status |
| **Discover** | Browse all sensors discovered via MQTT. Active sensors (receiving Coaty data) show a green dot; inactive sensors show red |
| **Services** | Create monitoring requests — choose a Feature of Interest (Temperature, Humidity, CO₂, …), location, and optional alert threshold. Each request is published to the broker and tracked locally |
| **Monitor** | Live sensor cards for every active service request, showing current value, running min/max, sensor count, and a Recharts time-series chart |

### 2.2 Connecting to Another Environment

Fill in the broker form on the Home page manually:

| Field | Example |
|-------|---------|
| Host | `10.0.32.39` |
| Port (WebSocket) | `9001` |
| Username | `tsmatchdemouser` |
| Password | `tsmatchdemouser` |

The dashboard connects over **MQTT over WebSocket** (`ws://host:port/mqtt`). Settings are persisted in `localStorage` and restored on the next visit.

---

## 3. How to Run TSMatch in Your Own Machine

**Prerequisites**

| Tool | Minimum version |
|------|----------------|
| Node.js | 18.x |
| npm | 9.x |

**Install dependencies**

```bash
cd tsmatch_web_dashboard
npm install
```

**Development server** (hot-module replacement, port 5173)

```bash
npm run dev
```

**Production build**

```bash
npm run build       # outputs to dist/
npm run preview     # serve the built output locally on port 4173
```

**Managed start/stop scripts**

```bash
bash start_dashboard.sh   # builds and starts in the background; writes PID to .dashboard.pid
bash stop_dashboard.sh    # kills the server and removes the PID file
```

---

## 4. Testing the Components

### 4.1 Test the Database

Verify that the TSMatch engine is persisting observations by checking the broker for recent `OBSERVATION` messages (the engine publishes aggregated results there):

```bash
mosquitto_sub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'fortiss-org.TSMATCH.NDATA.OBSERVATION' -v
```

Each line is one engine-aggregated observation written from the backend. If messages appear, the engine is running and data is flowing to the database. If silent, check the engine logs.

### 4.2 Test the Broker

Check that raw sensor data is reaching the broker from the Raspberry Pi nodes:

```bash
mosquitto_sub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'coaty/3/coaty.demonstrator2/+/+' -v
```

You should see a Coaty channel message every ~5 seconds for each active sensor (CO₂, Sound, Nova particulate, Temperature, Humidity). If nothing appears, the Raspberry Pi node is likely offline or disconnected from the network.

To verify general broker connectivity:

```bash
mosquitto_pub -h 10.0.32.39 -p 1883 \
  -u tsmatchdemouser -P tsmatchdemouser \
  -t 'test/ping' -m 'hello'
```

### 4.3 Test the Dashboard

1. Run `bash start_dashboard.sh` and confirm it prints `Dashboard started (PID …)`.
2. Open `http://localhost:4173` in a browser.
3. On the Home page, click **Connect to IIoT Lab** — the status indicator should turn green within a few seconds.
4. Navigate to **Discover** — sensor cards should appear after the discovery response arrives (allow ~5 s).
5. Check the browser console for `[MQTT IN]` and `[DISCOVERY]` log lines to confirm messages are being received.

---

## 5. Quick Troubleshooting

**Dashboard won't stop**
If `stop_dashboard.sh` reports "not running" but the page is still accessible, the PID file is stale. Find and kill the process manually:

```bash
pkill -f "vite preview"
```

**All sensors show red on Discover**
The MQTT subscription to Coaty topics failed. Check the browser console for `[MQTT]` errors. Confirm the broker is reachable and that the WebSocket port (9001) is not blocked by a firewall.

**Services page crashes on load**
Corrupted data in `localStorage` from a previous session. Open the browser DevTools console and run:

```javascript
localStorage.clear();
```

Then reload. Any existing service requests will need to be re-created.

**Monitor shows no cards**
Monitor only displays cards for requests created via the **Services** page. If you deleted all requests or cleared storage, go to Services and create new ones.

**Temperature / Humidity sensors show 0**
The DHT22 sensor node returns `result: 0` for both channels when it cannot read (CRC error or disconnected cable). Check that the sensor is physically connected to the Raspberry Pi GPIO header and that the Pi is powered on.

---

## 6. MQTT Topics

| Constant | Topic |
|----------|-------|
| `DISCOVERY_TOPIC` | `fortiss-org.TSMATCH.NDATA.DISCOVERY` |
| `DEADVERTISE_TOPIC` | `fortiss-org.TSMATCH.NDATA.DEADVERTIZE` |
| `OBSERVATION_REQUEST_TOPIC` | `fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST` |
| `RESPONSE_TOPIC` | `fortiss-org.TSMATCH.NDATA.SERVICE_RESPONSE` |
| `OBSERVATION_TOPIC` | `fortiss-org.TSMATCH.NDATA.OBSERVATION` |
| `RAW_OBSERVATION_TOPIC` | `fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION` |
| `DISCOVERY_ALL_TOPIC` | `fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL` |
| `DISCOVERY_ALL_RESPONSE_TOPIC` | `fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL` |

---

## 7. Project Structure

```
tsmatch_web_dashboard/
├── src/
│   ├── components/       # Layout, SensorChart
│   ├── constant/         # constants.js — topics, broker defaults, version
│   ├── hooks/            # useObservations — real-time data aggregation hook
│   ├── pages/            # HomePage, DiscoverPage, ServicesPage, MonitorPage
│   ├── reducer/          # Redux reducers (device, observation, request, response, broker, …)
│   ├── service/          # MQTTClientService, DeviceService, AspectService, StorageService
│   ├── store/            # Redux store
│   ├── theme/            # Color tokens
│   └── utils/            # DataAggregationUtils — 10-second windowed averaging
├── index.html
├── vite.config.js
└── package.json
```

---

## 8. State Persistence

The following Redux slices are saved to `localStorage` on every state change and restored on startup:

- `requestList` — active monitoring requests (external/auto-generated requests are excluded)
- `responseList` — engine responses / sensor groupings
- `constantsObject` — broker configuration

Observation history, min/max tracking, and chart visibility are stored under separate keys (`observation_historical_data`, `observation_min_max_data`, `graph_visibility_state`).

---

## 9. Tech Stack

| Library | Purpose |
|---------|---------|
| React 18 | UI |
| Redux 5 + react-redux 9 | State management |
| react-router-dom 6 | Client-side routing |
| mqtt.js 5 | MQTT over WebSocket |
| recharts 2 | Sensor charts |
| lucide-react | Icons |
| Vite 5 | Build tool |

---

## 10. License

MIT — see [LICENSE](../LICENSE) for details.
