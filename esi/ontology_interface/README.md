# Ontology Interface Module

Provide an interface to TSMatch for importing a new IoT ontology.

## Prerequisites
- Docker
- Set environment variables inside [.env](.env) file

## How to run?
Two scripts are provided to start and stop the ontology interface.

To start:
```
chmod +x start_ontology_interface.sh
./start_ontology_interface.sh
```
To stop:
```
chmod +x stop_ontology_interface.sh
./stop_ontology_interface.sh
```

## How it works?
The module contains a REST API to import ontology data into TSMatch. API accepts either a URL to where the data is hosted or directly
the data itself in json format. Aggregation points (centralized points, see the latest paper by IIoT Lab, fortiss GmbH) can
be also given inside the request.

Two possible request content:
```
{
    "data": "... ontology data in json ...",
    "type: "json",
    "aggregation_points": ["ap1_name", "ap2_name" ,,,]
}
``` 
```
{
    "url": "https://raw.githubusercontent.com/fiesta-iot/ontology/master/fiesta-iot.owl"
    "type": "owl"
}
```
Ontology import process:
1. Delete the current IoT ontology data together with sensor matching
2. Import new ontology data
3. Find and mark aggregation points
4. Notify semantic matchmaking modules for the ontology change
