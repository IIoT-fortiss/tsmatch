/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Service request related operations, e.g. creating and deleting a service request
 */

import * as mqtt from "mqtt";
import ServiceRequestInterface from "../interface/ServiceRequestInterface";
import * as Constants from '../constant/Constants';
import RequestDeletionInterface from "../interface/RequestDeletionInterface";

/**
 * This class includes the functionalities of the TSMatch that are related with service requests
 * e.g. creating and deleting a service request
 */
export default class RequestService {
    private mqttClient: mqtt.MqttClient;

    constructor(mqttClient: mqtt.MqttClient) {
        this.mqttClient = mqttClient;
    }

    /**
     * Create a new service request
     * @param serviceDescription: service request description
     */
    request(serviceDescription: ServiceRequestInterface) {
        this.mqttClient.publish(Constants.TOPIC_SERVICE_REQUEST, JSON.stringify(serviceDescription));
    }

    /**
     * Delete a given service request
     * @param deleteRequest: delete request description
     */
    deleteRequest(deleteRequest: RequestDeletionInterface) {
        this.mqttClient.publish(Constants.TOPIC_REQUEST_DELETION, JSON.stringify(deleteRequest));
    }
}
