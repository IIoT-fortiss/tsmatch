import * as Constants from "./constants";
import mqtt from "mqtt";

const brokerURL = 'mqtt://' + Constants.MQTT_HOST + ":" + Constants.MQTT_PORT;
const mqttConnectOptions = {
    "username": Constants.MQTT_USERNAME,
    "password": Constants.MQTT_PASSWORD
}
let client;

export default class MQTTClient {
    isConnected = false;

    constructor() {
        client = mqtt.connect(brokerURL, mqttConnectOptions)

        client.on('connect', this.onConnect);
        client.on('disconnect', this.onDisconnect);

        client.on('message', this.onMessage);
    }

    onConnect() {
        console.log("Connected to the broker: ", brokerURL);
        this.isConnected = true;
    }

    onDisconnect() {
        console.log("Disconnected from the broker!");
        this.isConnected = false;
    }

    onMessage(topic, message) {
        console.log("Message received: ", topic, " - ", message.toString())
    }

    publish(topic, message) {
        client.publish(topic, message);
    }

    subscribe(topic) {
        console.log(topic)
        client.subscribe(topic);
    }

    disconnect() {
        client.end();
    }
}
