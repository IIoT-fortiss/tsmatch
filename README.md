# TSMatch Versions History

- v5.0, improved client 2026 (under development)
- v4.0, improved client, bug correction and usability, 2025
- v3.0, improved client and integration of NLP, 2024

TSMatch is a fortiss middleware that supports semantic matchmaking between IoT data sources (Things) and IoT services. The main goal of TSMatch is to automate the data exchange between IoT data sources and services, while satisfying the service needs. This branch introduces enhancements and fixes for the TSMatch module.

---

# 1. How it Works: Components, Interfaces, Connections, Dependencies on External Software

The main goal of TSMatch is to automate the data exchange between IoT data sources and services, while satisfying the service needs.
For that, release v1 of TSMatch follows a semantic similarity matchmaking approach. Release v2 of TSMatch considers a ML-based approach.

Following a client-server approach, TSMatch comprises a server-side, the TSMatch engine, and a TSMatch client.

The [TSMatch Engine](./semantic_matchmaking) is composed of 2 main functional blocks and several interfaces:

- [Semantic Matchmaking](./semantic_matchmaking): Performs semantic matchmaking between IoT Things descriptions (stored on a database) and Ontologies. The result is a set of enriched data nodes, which are also stored in a database.
- [Data aggregation](./data_aggregation): Sensor data aggregator.
- [Ontology interface](./ontology_interface): Provides support for ontologies to be imported into TSMatch.
- [Connectors](./connectors): Different connectors, e.g., Mosquitto to RabbitMQ; HTTP/REST, etc.
- [External Service Interface](./esi): Interface based on OpenAPI to interconnect to an external service registry.

The input and output of the matchmaking and data aggregation processes are stored on a local Neo4J database:

- [Neo4j Graph DB](./graphdb): stores Things descriptions, service descriptions, ontologies, and new data nodes (aggregated Things based on a category, e.g., temperature measurement).

The [TSMatch client](./tsmatch_client) provides you with the Android client (source and binary).

Moreover, TSMatch relies on the following external components:

- [An MQTT broker](./broker): TSMatch currently relies on an MQTT broker based on Mosquitto as message bus. The TSMatch client and engine interconnect to the MQTT broker.
- [Thing discovery](./thing_discovery): IoT Thing discovery is supported via [Coaty](https://coaty.io).
- [Service Registry](./service_registry): Holds a set of service descriptions. Currently holds environment monitoring service specification examples based on OWL and WSDL, which the user can select via the TSMatch client.

For the purpose of demonstration, you can also consider the following:

- [IoT Things](./thing): An IoT Thing implementation using Raspberry Pi devices and physical sensors.
- [Datasets](./dataset): All the datasets used in TSMatch:
  - [Ontologies](./ontology): A copy of the FIESTA-IoT project which can be used to play with TSMatch.
  - [Testing](./testing), [Testing Cleaned](./testing_cleaned), [Training](./training), [Training Cleaned](./training_sensors): collected sets of IoT Things descriptions used as testing and training sets.
  - [word2vec](./word2vec): the word corpus used to train the ML Word2Vec algorithm TSMatch relies upon.

<div align="center">
<img src="./architecture.png" alt="TSMatch Architecture">
</div>

For a full technical description, please refer to the [documentation](./documentation) which contains the technical report explaining all components. A shorter presentation is also provided, along with several scientific papers related to TSMatch and its validation.

---

# 2. How to Run TSMatch

## 2.1 Prerequisites

### Operating System

- **Ubuntu 20.04 or later** (recommended)

---

### System Dependencies

Install the following before proceeding:

```bash
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl git wget unzip build-essential
```

---

### Java JDK 17 (required for Android development)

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

---

### Node.js (v18 or later recommended)

```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v
npm -v
```

---

### Python 3.12

```bash
sudo apt-get install -y python3.12 python3.12-venv python3-pip
python3 --version
```

---

### Docker & Docker Compose

```bash
# Install Docker
sudo apt-get install -y docker.io
sudo systemctl enable docker
sudo systemctl start docker

# Add your user to the docker group (avoids using sudo)
sudo usermod -aG docker $USER
newgrp docker

# Verify
docker --version
docker compose version
```

---

### Android Studio (for TSMatch Client development)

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

5. Install KVM for emulator acceleration (recommended):
```bash
sudo apt-get install -y qemu-kvm libvirt-daemon-system libvirt-clients bridge-utils
sudo adduser $USER kvm
# Log out and back in for this to take effect
```

6. Install required Android SDK components via Android Studio SDK Manager:
   - **SDK Platform:** Android 10 (API 29) or higher
   - **Build Tools:** 29.0.2 or later
   - **NDK (Side by side)**
   - **Android Emulator**
   - **Android SDK Platform-Tools**

---

### React Native CLI (for building the TSMatch Android client from source)

```bash
npm install -g react-native-cli
```

> The project uses React Native. Do **not** open and run it as a plain Android project in Android Studio. Use the React Native CLI instead:
> ```bash
> cd tsmatch_client
> npm install
> npx react-native run-android
> ```

---

### Additional Tools

- **(Optional) Postman** – for testing the Ontology Interface REST API: https://www.postman.com/downloads/
- **Connection to internal PR01 network** – required for accessing Neo4j and MQTT broker at the default IPs.

---

### Dependencies Summary

| Dependency | Version | Purpose |
|---|---|---|
| Java JDK | 17 | Android build toolchain |
| Node.js | 18+ | React Native / JS runtime |
| Python | 3.12 | TSMatch engine scripts |
| Docker | latest | Container orchestration |
| Android Studio | latest | Android SDK & emulator |
| React Native CLI | latest | Build & run Android client |
| Neo4j | — | Graph database (external) |
| Mosquitto (MQTT) | — | Message broker (external) |
| Coaty | — | IoT Thing discovery (external) |

---

## 2.2 Deploy TSMatch Engine

Clone the repository:

```bash
git clone https://git.fortiss.org/iiot/iiot_lab/tsmatch.git
cd tsmatch
```

Set up environment variables — open the `.env` file with your editor of choice and configure it:

```bash
nvim .env
```

Currently the following default values are needed for the `.env` file:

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

Run the TSMatch Engine (server-side) locally, or access 10.0.32.29, after ensuring that IP addresses in the various `.env` files correspond to the IP of your (wireless, local) network:

```bash
chmod +x start_tsmatch_locally.sh
./start_tsmatch_locally.sh
```

[`start_tsmatch_locally.sh`](./start_tsmatch_locally.sh) stops any currently running TSMatch components and restarts each container. To stop all containers, run:

```bash
chmod +x stop_tsmatch.sh
./stop_tsmatch.sh
```

Check with the usual Docker commands that all required containers are running:

```bash
docker ps
```

Initially the sensors are registered in MQTT and advertised via coaty.io (thing_discovery). The TSMatch component observes the registered sensors and stores the sensor data (including sensor, Thing, and feature of interest descriptions) in the Neo4J database. The TSMatch client (app) will ask you to fill in a basic service request; after the service request is advertised, TSMatch will:

- Receive the service request and store it in the graphDB.
- Select sensors based on the feature of interest specified by the user (e.g., temperature).
- Group sensors based on an aggregation category defined by the user (e.g., per-room).
- Store a new node (linked sensor descriptions) in graphDB.
- Send the average value of the linked sensors to the APK.

---

## 2.3 Checking the Database

Verify the database connection via Neo4J Desktop or web browser — enter the default username and password and ensure the database is accessible:

```
http://10.0.32.39:7474
```

Check the status of things descriptions from the things in the lab, collected by coaty:
```
%%See all node labels
MATCH (n) RETURN DISTINCT labels(n)

%%See all nodes with relationships
MATCH (n)-[r]->(m) RETURN n, r, m LIMIT 50

%%Count nodes by type
MATCH (n) RETURN labels(n), count(n)
```

IF required, import ontologies to TSMatch by sending a PUT request to port 8080, either with Postman or via the following command:

```bash
curl -X PUT -H "Content-Type: application/json" \
  -d '{"data": "http://path/to/ontology.owl"}' \
  http://10.0.32.39:8080/ontology
```

---

## 2.4 Deploy RPI Things

To play with TSMatch, use the synthetic Things stored in [IoT Things](./thing). Specifically, use the Raspberry Pi-based Thing, which generates temperature values (currently capped at 20°C; this can be adapted). The Thing must be started separately via the start script in the `thing/raspberry_pi` directory:

```bash
chmod +x start_thing.sh
./start_thing.sh
```

---

## 2.5 Run TSMatch Client

An Android APK is available for testing. The APK file is located under [tsmatch_client](./tsmatch_client/android/app/build/outputs/apk/release).

**Requirements:**
- Minimum SDK version: 16 (Android 4.1 and above).
- A file manager app on the smartphone (e.g., EZ File Explorer, File Manager) if one is not pre-installed.
- Installation of unknown apps must be allowed on the smartphone (the app is not on the Play Store). Instructions on how to enable this [are available here](https://www.verizon.com/support/knowledge-base-222186/).


### Installation

- Connect your phone to a computer with a USB cable and transfer the APK file, or download it directly from the git repository.
- Use a file manager to navigate to the folder where the APK is located and install it.

#### Build from source (React Native)

**Requirements to Install, v5.0**
- Java 17
- Gradle 8.9
- Android Gradle Plugin 8.3.0
- compileSdkVersion 36
- targetSdkVersion 36
- minSdkVersion 24 (required by RN 0.85)
- AGP 8.6.0
- Kotlin 2.1.0

React Native:
- react-native 0.85.3
- Maven artifact changed from com.facebook.react:react-native:+ → com.facebook.react:react-android:0.85.3

```bash
cd tsmatch_client
npm install (if this fails try npm install --legacy-peer-deps)
npm install react-native-screens@latest --legacy-peer-deps
npm install mqtt --legacy-peer-deps
cd android && ./gradlew --stop && ./gradlew clean && cd ..
npx react-native run-android --deviceId R58N41NGSNF
npx react-native run-android
```

Check the adb devices, to see if your device is connected via USB, or consider an emulated device e.g., via Android Studio.


---


# 3. Contributing

Feel free to contribute to the current release. Please follow the guidelines in `CONTRIBUTING.md`.

---

# 4. License

Code and documentation copyright 2025 fortiss GmbH, under the MIT license.

Documentation is licensed under CC.

---

# 5. Credits and Acknowledgements

TSMatch has been partially supported by the Horizon Europe project EFPF, Grant Agreement 825075 (2019–2023), and by the SemComIIoT project (2023-2026).

**TSMatch v1.0 team**
- Nisrine Bnouhanna
- Erkan Karabulut
- Jorge de Lima Tostes
- Rute C. Sofia

**TSMatch v2.0 team**
- Erkan Karabulut
- Tiago Rodrigues
- Mitula Donga
- Mert Sarac
- Rute C. Sofia

**TSMatch v3.0 team**
- Mehriniso Mangliyeva
- Rute C. Sofia

**TSMatch v4.0 team**
- Ricardo Lima *RN ~0.65-0.66
- Rute C. Sofia

**TSMatch v5.0 team**
- Guilherme Carmo RN ~0.83
- Rute C. Sofia


