/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * IoT thing related operations, e.g. getting all available things
 */

import * as mqtt from "mqtt";
import * as Constants from "../constant/Constants";

/**
 * This class includes the functionalities of the TSMatch that are related with IoT things
 * e.g. getting a list of available IoT sensors
 */
export default class ThingService {
    private mqttClient: mqtt.MqttClient;

    constructor(mqttClient: mqtt.MqttClient) {
        this.mqttClient = mqttClient;
    }

    /**
     * Request all available sensors
     */
    requestAllThings() {
        this.mqttClient.publish(Constants.TOPIC_REQUEST_ALL_SENSORS, "");
    }
}
