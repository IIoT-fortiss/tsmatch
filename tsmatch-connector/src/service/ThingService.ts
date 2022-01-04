import * as mqtt from "mqtt";
import * as Constants from "../constant/Constants";

export default class ThingService {
    private mqttClient: mqtt.MqttClient;

    constructor(mqttClient: mqtt.MqttClient) {
        this.mqttClient = mqttClient;
    }

    requestAllSensors() {
        this.mqttClient.publish(Constants.TOPIC_REQUEST_ALL_SENSORS, "");
    }
}
