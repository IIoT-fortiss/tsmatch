# TSMatch v3.0-MM Middleware

TSMatch is a fortiss middleware that supports semantic matchmaking between IoT data sources (Things) and IoT services. The main goal of TSMatch is to automate the data exchange between IoT data sources and services, while satisfying the service needs. This branch introduces enhancements and fixes for the TSMatch module.

# 1. How it Works: Components, Interfaces, Connections, Dependencies on External Software

The main goal of TSMatch is to automate the data exchange between IoT data sources and services, while satisfying the service needs.
For that, release v1 of TSMatch  follows a semantic similarity matchmaking approach. Release v2 of TSMatch considers a ML-based.

Following a client-server approach, TSMatch comprises a server-side, the TSMatch engine, and a TSMatch client.

The [TSMatch Engine](./semantic_matchmaking): is composed of 2 main functional blocks and several interfaces:

- [Semantic Matchmaking](./semantic_matchmaking): Performs  semantic matchmaking between IoT Things descriptions (stored on a database) and Ontologies. The result is a set of enriched data nodes, which are also stored in a database.
- [Data aggregation](./data_aggregation): Sensor data aggregator.
- [Ontology interface](./ontology_interface): Provides support for ontologies to be imported into TSMatch.
- [Connectors](./connectors): Different connectors, e.g., Mosquitto to RabbitMQ; HTTP/REST, etc.
- [External Service Interface](./esi): Interface based on OpenAPI to interconnect to an external service registry.

The input and output of the matchmaking and data aggregation processes are stored on a local Neo4J database:

- [Neo4j Graph DB](./graphdb), storing Things descriptions, service descriptions, ontologies, and new data nodes (aggregated Things based on a category, e.g., temperature measurement).

The [TSMatch client](./tsmatch_client) provides you with the Android client (source and binary).

Moreover, TSMatch relies on the following external components:

- [An MQTT broker](./broker). TSMatch currently relies on an MQTT broker based on Mosquitto as message bus. The tsmatch client and engine interconnect to the MQTT broker.
- [Thing discovery](./thing_discovery): IoT Thing discovery is supported via [Coaty](https://coaty.io)
- [Service Registry](./service_registry): Holds a set of service descriptions. Currently holds environment monitoring service specification examples based on OWL and WSDL, which the user can select via the TSMatch client.

For the purpose of demonstration, you can also consider the following:

- [IoT Things](./thing): An IoT Thing implementation using Raspberry Pi devices and physical sensors 


- [Datasets](./dataset): All the datasets used in TSMatch:
-- [Ontologies](./ontology). We provide a copy of the FIESTA-IoT project which can be used to play with TSMatch.
-- [Testing](./testing), [Testing Cleaned](./testing_cleaned), [Training](./training), [Training Cleaned](./training_sensors),holding a collected set of IoT Things descriptions that have been used respectively as testing and training sets.
-- [word2vec](./word2vec), holding the wording that has been used to train the ML Word2Vec algorithm TSMatch relies upon.



<div align="center">
<img src="./architecture.png" alt="TSMatch Architecture">
</div>

For a full technical description, please refer to the [documentation](./documentation) which contains the technical report that explains all components. A shorter presentation is also provided. In this folder, you also have a few scientific papers related with the TSMatch aspects and its validation.

# 2.How to Run TSMatch

## 2.1 Prerequisites
Technology stack used for this project: 


* Operating System: Ubuntu
* Software
	* Python (stable version 3.12)
	* Docker Alpine
	* Node.js

* Dependencies
	* Neo4j database
	* Coaty framework
* Additional Tools
	* (Optional) Postman for Ontology Interface
	* Connection to internal PR01 network

## 2.2 Deployment TSMatch Engine
Clone the repository:

```bash
git clone https://git.fortiss.org/iiot/iiot_lab/tsmatch.git
cd tsmatch
```



Set up environment variables for each component of TSMatch .env environment file with your editor of choice and configure it: 
```bash
nvim .env
```


Currently the following default values are needed for the .env file: 

NEO4J_HOST=10.0.33.39
NEO4J_PORT=7687
NEO4J_DATABASE=neo4j
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=tsmatchdemouser

# MQTT Broker
BROKER_HOST=10.0.33.39
BROKER_PORT=1883
BROKER_USERNAME=tsmatchdemouser
BROKER_PASSWORD=tsmatchdemouser


Run the TSMatch Engine (server-side) Locally

Ensure that the IP addresses in the various .env files correspond to the IP of your (wireless, local) interface.

In order to run TSMatch on a LAN, type the following command:
```
chmod +x start_tsmatch_locally.sh
./start_tsmatch_locally.sh
```

[`start_tsmatch_locally.sh`](./start_tsmatch_locally.sh) file stops the currently running TSMatch components if there any, 
and then restarts each container. In order to stop all of the containers, run the following script:

```
chmod +x stop_tsmatch.sh
./stop_tsmatch.sh
```

[`stop_tsmatch.sh`](stop_tsmatch.sh) scripts stops each of the TSMatch components if they are running.

Check with the usual docker commands that all required containers are adequately running.

-   Upon start, the sensors are registered in MQTT and advertised via coaty.io (thing_discovery). The TSMatch component observes the registered sensors and stores the sensor data (include sensor, Thing, feature of interest description in the DB).
-   Then, the TSMatch client (app) will ask you to fill in some basic service request through thecommand line, then the service request is advertised.
-   The TSMatch engine then:

1.  receives the service request and stores it in the graphDB. 
2.  Sensors are first selected based on the feature of interest specified by the user (e.g., temperature).
3.  Sensors are grouped based upon an aggregation category defined by the user (e.g., per-room).
4.  A new node (linked sensor descriptions) is stored in graphDB.
5.  The average value of the linked sensors are then sent to the apk.

## 2.3 Prepare the Database

Verify database connection by using Neo4J desktop or web browser, enter default username and password and ensure that database is accessible:

```bash
10.0.33.39:7474
```


Import ontologies to TSMatch, send a POST request to port 8080 with either Postman or by following command

```bash
curl -X PUT -H "Content-Type: application/json" -d '{"data": "http://path/to/ontology.owl"}' http://10.0.33.39:8080/ontology
```


## 2.4 Use Synthetic Things

To play with TSMatch, you can use the synthetic Things that are stored in [IoT Things](./thing). Specifically, use the Raspberry PI based Thing, which generates values for Temperature (currently until 20C; you can adapt this). Thing has to be started separately via the start script in the thing/raspberr_pi directory.
```bash
chmod +x start_thing.sh
./start_thing.sh
```

## 2.5 TSMatch client
There is currently an Android app that can be tested. The apk file is located under [tsmatch_client](./tsmatch_client/android/app/build/outputs/apk/release)

Requirements: 

- Minimum SDK version of the app is 16. This means it supports Android 4.1 and above.
- In case there is no file manager in the smart phone, install one from the google Play Store. Some popular ones: EZ File Explorer, File Manager.  
- Installing unknown apps must be allowed on the smart phone, since the app is not in Play Store.
The way to allow unknown apps on a smart phone changes according to android version. How to do it is explained [here](https://www.verizon.com/support/knowledge-base-222186/).

Installation:

- Connect your phone to a computer with a USB cable and move the APK file into your smart phone, or download it diretly from the git.
- With a file manager, move into the folder where the apk file is located.
# 3. Interconnecting with the EFPF Data Spine: EFPF Connector

Run with NPM:
```bash
cd efpf_connector
npm install 
npm run build
npm run service
```
Run with provided docker container runner script:
```bash
cd efpf_connector
chmod +x start_efpf_connector.sh
./start_efpf_connector.sh
```

# 4. Contributing
- feel free to contribute to the current release. Please consider the guidelines in CONTRIBUTING.md. 


# 5. License

Code and documentation copyright 2025 fortiss GmbH, under the MIT license.

Documentation is licensed under CC.

# 6. Credits and Acknowledgements

TSMatch has been partially supported via the Horizon Europe project EFPF Grant Agreement 825075 (2019-2023).

TSMatch v1.0 team
- Nisrine Bnouhanna
- Erkan Karabulut
- Jorge de Lima Tostes
- Rute C. Sofia

TSMatch v2.0 team
- Erkan Karabulut
- Tiago Rodrigues
- Mitula Donga
- Mert Sarac
- Rute C. Sofia

TSMatch v3.0 team
- Mehriniso Mangliyeva
- Rute C. Sofia
