# Demonstrator2 implemnatation for EFPF pilots

In demonstrator 2, entitled "Decentralized Data Exchange", the scenario focuses on data exchange between IIoT devices and IoT services using data mapping based on service requirements. This achieved via TSMatch component and TSMatch Application.

## Installation, Building, and Runing The TSMatch Components

Use the package manager [npm](https://www.npmjs.com/) for the installation of modules and packages

### database

```bash
docker image build db
docker run db
```

### broker

```bash
docker image build broker
docker run broker
```

### sensor

```bash
cd Thing_Temp
npm install
npm run build
npm start 
```

### TSMatch API

```bash
cd TSMatch_API
npm install 
npm run build
npm run service
```

### TSMatch Engine

```bash
cd TSMatch_Engine
npm install 
npm run build
npm run service
```
