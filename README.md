# Demonstartor2

In demonstrator 2, entitled "Decentralized Data Exchange", the scenario focuses on data exchange between IIoT devices and IoT services using data mapping based on service requirements. This achieved via TSMatch component and TSMatch Application.

## Installation

Use the package manager [npm](https://www.npmjs.com/) to installation of modules for each folder 

### database

Install the open source PostgreSQL database on your machine (version 9.5 or higher. In this set-up, the admin user is postgres and its password is postgres

### broker

```bash
cd broker
npm install 
```

### sensor

```bash
cd OPCsensor
npm install 
```

```bash
cd sensor
npm install 
```

```bash
cd sensor1
npm install 
```

```bash
cd sensor2
npm install 
```

```bash
cd sensor3
npm install 
```

```bash
cd sensor4
npm install 
```

### TSMatchApp

```bash
cd TSMatchApp
npm install 
```

### TSMatchComponent

```bash
cd TSMatchComponent
npm install 
```

## building and running

### broker

To start the broker: 

```bash
cd broker
npm start
```

To see all the messages subscriptions and published messages:

```bash
cd broker
npm start:verbose
```

### sensor

To build the application and start the sensor coaty agent

```bash
cd OPCsensor
npm run build
```
To start the OPC UA server 
```bash
npm run opcua:server
```
To start the sensor coaty agent
```bash
npm run producer
```

```bash
cd sensor
npm run build
npm start
```

```bash
cd sensor1
npm run build
npm start
```

```bash
cd sensor2
npm run build
npm start
```

```bash
cd sensor3
npm install 
```

```bash
cd sensor4
npm run build
npm start
```

### TSMatchComponent

To build and run the service (changes to the source code require a new build)

```bash
cd TSMatchComponent
npm run build
npm run service
```

### TSMatchApp

To build and run the service (changes to the source code require a new build)

```bash
cd TSMatchApp
npm run build
npm run service
```

## Runtime

-   Upon start, the sensors are registred and advertized. The TSMatch component observe the registred sensors and store the sensor data(include sensor, thing, feature of interest description in the DB) 
-   Then, TSMatch App will ask you to fill in some basic service request through thecommand line, then the service request is advertized
-   The TSMatch componenent then:

1.  received the service request and store the data in the DB. 
2.  Sensors are first selected based on the feature of interest specified by the user (i.e. temperature) 
3.  Sensors are grouped absed on the grouping defined by the user (i.e per-room)
4.  Average value per group is then created and advertized

-   The TSMatch app observes advertized events about sensor selection results and shows it in the command line
