import * as mqtt from 'mqtt';
import * as Constants from './constant/Constants';
import ServiceRequestInterface from "./interface/ServiceRequestInterface";
import ThingService from "./service/ThingService";
import RequestService from "./service/RequestService";
import RequestDeletionInterface from "./interface/RequestDeletionInterface";

export default class TSMatchConnector {
    private mqttClient: mqtt.MqttClient;
    private isConnected: boolean;

    private sensorAddedCallback: CallableFunction | undefined;
    private sensorRemovedCallback: CallableFunction | undefined;
    private getAllSensorCallback: CallableFunction | undefined;
    private serviceResponseCallback: CallableFunction | undefined;
    private observationReceivedCallback: CallableFunction | undefined;

    private thingService: ThingService | null;
    private requestService: RequestService | null;

    constructor(connectionParameters: any, onTSMatchConnect: CallableFunction) {
        this.mqttClient = mqtt.connect(connectionParameters.url, connectionParameters.options);

        this.mqttClient.on("connect", () => this.onMQTTConnect(onTSMatchConnect));
        this.mqttClient.on("message", (topic, payload) => this.onMQTTMessage(topic, payload));
        this.mqttClient.on("error", (error => this.onMQTTError(error, onTSMatchConnect)));
        this.mqttClient.on("disconnect", (() => this.onMQTTDisconnect()));

        this.thingService = null;
        this.requestService = null;

        this.isConnected = false;
    }

    onMQTTConnect(onTSMatchConnect: CallableFunction) {
        console.log("Connected to the TSMatch broker.");

        this.mqttClient.subscribe(Constants.TOPIC_DISCOVERY);
        this.mqttClient.subscribe(Constants.TOPIC_DEADVERTISEMENT);
        this.mqttClient.subscribe(Constants.TOPIC_RESPONSE_ALL_SENSORS);
        this.mqttClient.subscribe(Constants.TOPIC_SERVICE_RESPONSE);
        this.mqttClient.subscribe(Constants.TOPIC_OBSERVATION);

        this.thingService = new ThingService(this.mqttClient);
        this.requestService = new RequestService(this.mqttClient);

        this.isConnected = true;
        onTSMatchConnect(true);
    }

    onMQTTMessage(topic: String, payload: Buffer) {
        switch (topic) {
            case Constants.TOPIC_SERVICE_RESPONSE:
                if (this.serviceResponseCallback != undefined) {
                    this.serviceResponseCallback(payload);
                }
                break;
            case Constants.TOPIC_RESPONSE_ALL_SENSORS:
                if (this.getAllSensorCallback != undefined) {
                    this.getAllSensorCallback(payload);
                }
                break;
            case Constants.TOPIC_DISCOVERY:
                if (this.sensorAddedCallback != undefined) {
                    this.sensorAddedCallback(payload);
                }
                break;
            case Constants.TOPIC_DEADVERTISEMENT:
                if (this.sensorRemovedCallback != undefined) {
                    this.sensorRemovedCallback(payload);
                }
                break;
            case Constants.TOPIC_OBSERVATION:
                if (this.observationReceivedCallback != undefined) {
                    this.observationReceivedCallback(payload);
                }
                break;
        }
    }

    onMQTTError(error: any, onTSMatchConnectionError: CallableFunction) {
        console.error(JSON.stringify(error));
        this.isConnected = false;
        onTSMatchConnectionError(false);
    }

    onMQTTDisconnect() {
        console.log("Disconnected from the TSMatch");
        this.isConnected = false;
    }

    subscribeSensorDiscovery(callback: CallableFunction) {
        if (this.checkConnection()) {
            this.sensorAddedCallback = callback;
            console.log("Subscribed to sensor discovery");
        }
    }

    subscribeSensorRemoval(callback: CallableFunction) {
        if (this.checkConnection()) {
            this.sensorRemovedCallback = callback;
            console.log("Subscribed to sensor removal");
        }
    }

    unSubscribeSensorDiscovery() {
        if (this.checkConnection()) {
            this.sensorAddedCallback = undefined;
            console.log("Unsubscribed to sensor discovery");
        }
    }

    unSubscribeSensorRemoval() {
        if (this.checkConnection()) {
            this.sensorRemovedCallback = undefined;
            console.log("Unsubscribed to sensor removal");
        }
    }

    requestAllSensors(callback: CallableFunction) {
        if (this.checkConnection()) {
            console.log("Getting all available sensors...");
            if (this.thingService != null) {
                this.getAllSensorCallback = callback;
                this.thingService.requestAllSensors();
            }
        }
    }

    serviceRequest(requestDescription: ServiceRequestInterface, responseCallback: CallableFunction, observationCallback: CallableFunction) {
        if (this.checkConnection()) {
            if (this.requestService != null) {
                this.serviceResponseCallback = responseCallback;
                this.observationReceivedCallback = observationCallback;
                this.requestService.request(requestDescription);
            }
        }
    }

    deleteRequest(deleteRequest: RequestDeletionInterface) {
        if (this.checkConnection() && this.requestService != null) {
            this.requestService.deleteRequest(deleteRequest);
            console.log("Delete request is sent.");
        }
    }

    checkConnection(): boolean {
        if (this.isConnected) {
            return true;
        }

        console.error("Client is not connected to the TSMatch!");
        return false;
    }
}
