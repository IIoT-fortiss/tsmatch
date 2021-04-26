import * as Constants from "./constants";
import mqtt from "mqtt";

const brokerURL = 'mqtt://' + Constants.MQTT_HOST + ":" + Constants.MQTT_PORT;
const mqttConnectOptions = {
    "username": Constants.MQTT_USERNAME,
    "password": Constants.MQTT_PASSWORD
}
let client;
let isConnected = false;
let responseList = [];

export default class MQTTClient {
    constructor() {
        client = mqtt.connect(brokerURL, mqttConnectOptions)
        client.on('connect', this.onConnect);
        client.on('disconnect', this.onDisconnect);
        client.on('message', this.onMessage);
    }

    onConnect() {
        console.log("Connected to the broker: ", brokerURL);
        isConnected = true;
    }

    onDisconnect() {
        console.log("Disconnected from the broker!");
        isConnected = false;
    }

    onMessage(topic, message) {
        let timestamp = Date.now();
        let response = JSON.parse(message.toString());

        let requestId = null;
        if (response.name == "groupingNotPossible") {
            requestId = response.parentObject.objectId;
        } else {
            requestId = response.parentObject;
        }

        for (let element of responseList) {
            if (element.name === "groupingNotPossible") {
                if (element.parentObject.objectId == requestId) {
                    return;
                }
            } else {
                if (element.parentObject == requestId) {
                    return;
                }
            }
        }
        response.arrivalTime = timestamp;
        responseList.push(response);
    }

    publish(topic, message) {
        client.publish(topic, message, 2);
    }

    subscribe(topic) {
        client.subscribe(topic, 2);
    }

    disconnect() {
        client.end();
    }

    getResponseList() {
        return responseList;
    }
}
