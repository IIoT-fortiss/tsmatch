# TSMatch v2.0 Middleware

TSMatch is a fortiss middleware that supports semantic matchmaking between IoT data sources (Things) and IoT services. The main goal of TSMatch is to automate the data exchange between IoT data sources and services, while satisfying the service needs.
For that, TSMatch v2.0 relies on semantic matchmaking based on NLP with a neural network model.

Full information on how TSMatch works and its components is available in the [TSMatch Technical Report](./Documentation/IIoT___TSMatch_Technical_Report.pdf). 

Information on the ML-based semantic matchmaking is available [here](.//Documentation/MSc_Thesis.pdf). 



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

# 2. Getting Started: Run TSMatch


A full explanation on how to run TSMatch can be found in [documentation](./documentation), on the TSMatch technical report. This README provides a summarized version of the steps to take.

Each of the components listed above (except the Android app, and the libraries) runs inside a docker container. We provide various
shell scripts to run the TSMatch either locally on a single machine or running each container separately.

## 2.1 Start the TSMatch Engine (server-side) Locally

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

## 2.2 Separately running each module

We also provide a start and stop script to run each of the modules separately. Please refer to the folder of each module
to access the scripts.

## 2.3 Runtime

-   Upon start, the sensors are registered in MQTT and advertised via coaty.io (thing_discovery). The TSMatch component observes the registered sensors and stores the sensor data (include sensor, Thing, feature of interest description in the DB).
-   Then, the TSMatch client (app) will ask you to fill in some basic service request through thecommand line, then the service request is advertised.
-   The TSMatch engine then:

1.  receives the service request and stores it in the graphDB. 
2.  Sensors are first selected based on the feature of interest specified by the user (e.g., temperature).
3.  Sensors are grouped based upon an aggregation category defined by the user (e.g., per-room).
4.  A new node (linked sensor descriptions) is stored in graphDB.
5.  The average value of the linked sensors are then sent to the apk.

## 2.4 Use Synthetic Things

To play with TSMatch, you can use the synthetic Things that are stored in [IoT Things](./thing). Specifically, use the Raspberry PI based Thing, which generates values for Temperature (currently until 20C; you can adapt this). Thing has to be started separately via the start script in the thing/raspberr_pi directory.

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
- Click on apk file and follow the instructions of the apk installer on your smartphone.  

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

Code and documentation copyright 2022 fortiss GmbH, under the MIT license.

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
