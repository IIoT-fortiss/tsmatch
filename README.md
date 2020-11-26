# Demonstrator2 

In demonstrator 2, entitled "Decentralized Data Exchange", the scenario focuses on data exchange between IIoT devices and IoT services using data mapping based on service requirements. This achieved via TSMatch component and TSMatch Application.

## Installation, Building, and Running The TSMatch Components

Use the package manager [npm](https://www.npmjs.com/) for the installation of modules and packages

### database
Database uses latest [Postgres image](https://hub.docker.com/_/postgres). Run the container automatically with the provided script:
```bash
cd database
chmod +x start_database.sh
./start_database.sh
```

### broker
Broker uses [Alpine image](https://hub.docker.com/_/alpine?tab=tags) version 3.8: Run the container automatically with the provided script:
```bash
cd broker
chmod +x start_broker.sh
./start_broker.sh
```

### sensor

```bash
cd OPCsensor
npm install 
```

```bash
cd sensor
npm install
npm run build
npm start  
```

```bash
cd sensor2
npm install
npm run build
npm start 
```

```bash
cd sensor3
npm install 
npm run build
npm start 
```

### TSMatch API
Run with NPM:
```bash
cd TSMatch_API
npm install 
npm run build
npm run service
```
Run with provided docker container runner script:
```bash
cd TSMatch_API
chmod +x start_tsmatch_api.sh
./start_tsmatch_api.sh
```

### TSMatch Engine
Run with NPM:
```bash
cd TSMatch_Engine
npm install 
npm run build
npm run service
```
Run with provided docker container runner script:
```bash
cd TSMatch_Engine
chmod +x start_tsmatch_engine.sh
./start_tsmatch_engine.sh
```

## Runtime

-   Upon start, the sensors are registred and advertized. The TSMatch Engine observe the registred sensors and store the sensor data(include sensor, thing, feature of interest description in the DB) 
-   Then, TSMatch App will ask you to fill in some basic service request through thecommand line, then the service request is advertized
-   The TSMatch Engine then:

1.  received the service request and store the data in the DB. 
2.  Sensors are first selected based on the feature of interest specified by the user (i.e. temperature) 
3.  Sensors are grouped absed on the grouping defined by the user (i.e per-room)
4.  Average value per group is then created and advertized

-   The TSMatch app observes advertized events about sensor selection results and shows it in the command line

- comunication between TSMatch Engine and TSMatch App is through the TSMatch API which provide the following functionalities:

1. Send request 
2. Delete request 
3. receive response based on a specific request 
4. Advertized sensors 
5. De-advertize sensors that go offline 
6. Receive observations based on a specific request
