# TSMatch Data Aggregation Module
## Prerequisites
- Install Docker 
- Set environment variables inside [.env](.env) file

## How to run?
There are 2 scripts provided for running and stopping the module.
Run the starter script [start_data_aggregation.sh](start_data_aggregation.sh) using the following command on a terminal:
```
chmod +x start_data_aggregation.sh
./start_data_aggregation.sh
```
To stop the module, run the following command on a terminal:
```
chmod +x stop_data_aggregation.sh
./stop_data_aggregation.sh
```
## How it works?
### Setup phase
1. Listen for service requests published over MQTT
2. Listen for Thing discovery events published over MQTT
### Runtime phase
Upon receiving a service request:
1. Find sensors that matches to the ontology elements inside the service request
2. Store service request to sensors matching in the DB
3. Aggregate data from those sensors
4. Publish the data over MQTT

Upon receiving a Things Description (TD)
1. Check the relations of the received TD to ontology elements
2. Find if there is any service request that includes those ontology elements.
3. Update TD to service request matching both in the DB and in the memory
4. Include new sensor data in the aggregation process
