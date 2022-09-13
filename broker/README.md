# MQTT Broker

This is a [Mosquitto](https://mosquitto.org/) MQTT broker that runs on [Alpine](https://hub.docker.com/_/alpine) docker image. 
TSMatch requires an MQTT broker to establish communication between IoT devices.

## How to run?

2 scripts for running and stopping the MQTT broker is provided.

To start:
```
chmod +x start_broker.sh
./start_broker.sh
```
To stop:
```
chmod +x stop_broker.sh
./start_broker.sh
```
