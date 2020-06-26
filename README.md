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
### TSMatchApp
To build and run the service (changes to the source code require a new build)
```bash
cd TSMatchApp
npm run build
npm run service
```

### TSMatchComponent

To build and run the service (changes to the source code require a new build)
```bash
cd TSMatchComponent
npm run build
npm run service
```
