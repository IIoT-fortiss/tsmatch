# TSMatch Web Dashboard

**Version 6.0.0** — © 2025 fortiss GmbH · MIT License

A browser-based IoT monitoring dashboard that mirrors the TSMatch mobile application. Connect to an MQTT broker, discover sensors, submit service requests, and watch live aggregated observations in real time — all from a standard web browser.

---

## Prerequisites

| Tool | Minimum version |
|------|----------------|
| Node.js | 18.x |
| npm | 9.x |

---

## Installation

```bash
cd tsmatch_web_dashboard
npm install
```

---

## Development

```bash
npm run dev
```

Opens at `http://localhost:5173` with hot-module replacement.

---

## Production build

```bash
npm run build       # outputs to dist/
npm run preview     # serve the built output locally
```

---

## Configuration

No environment file is required. Broker settings are entered at runtime on the **Home** page and are persisted in `localStorage`.

### IIoT Lab quick-connect

Click **Connect to IIoT Lab** on the Home page to automatically fill in the fortiss IIoT Lab broker address and credentials.

### Custom broker

Fill in the broker form manually:

| Field | Example |
|-------|---------|
| Host | `10.0.32.39` |
| Port (WebSocket) | `9001` |
| Username | `tsmatchdemouser` |
| Password | `tsmatchdemouser` |

The dashboard connects over **MQTT over WebSocket** (`ws://host:port/mqtt`).

---

## Features

### Home
- One-click connection to the fortiss IIoT Lab
- Custom broker form with credential support
- Live connection status indicator in the sidebar

### Discover
- Automatic sensor discovery via MQTT `DISCOVERY` and `DISCOVERY_ALL` topics
- Searchable and filterable device grid
- Navigate directly to Services with a pre-filled device context

### Services
- Create monitoring requests (Feature of Interest, location, unit, threshold)
- Requests are published over MQTT and tracked locally
- Delete requests and their associated observations at any time
- Auto-resubmit unanswered requests when raw observations arrive

### Monitor
- Real-time sensor cards showing current value, running min/max, and sensor count
- Recharts line chart per sensor with 1 h / 24 h / 7 d / All time ranges
- Configurable sort order: Last Updated, Type, Alphabetical, Newest
- Sensor data aggregated every 10 seconds using a sophisticated per-device averaging algorithm
- Historical data persisted in `localStorage` across page refreshes

---

## MQTT topics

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

## Project structure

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

## State persistence

The following Redux slices are saved to `localStorage` on every state change and restored on startup:

- `requestList` — active monitoring requests
- `responseList` — engine responses / sensor groupings
- `constantsObject` — broker configuration

Observation history, min/max tracking, and chart visibility are stored under separate keys (`observation_historical_data`, `observation_min_max_data`, `graph_visibility_state`).

---

## Tech stack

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

## License

MIT — see [LICENSE](../LICENSE) for details.
