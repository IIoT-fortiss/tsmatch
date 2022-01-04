import * as mqtt from "mqtt";
import ServiceRequestInterface from "../interface/ServiceRequestInterface";
import * as Constants from '../constant/Constants';
import RequestDeletionInterface from "../interface/RequestDeletionInterface";

export default class RequestService {
    private mqttClient: mqtt.MqttClient;

    constructor(mqttClient: mqtt.MqttClient) {
        this.mqttClient = mqttClient;
    }

    request(serviceDescription: ServiceRequestInterface) {
        this.mqttClient.publish(Constants.TOPIC_SERVICE_REQUEST, JSON.stringify(serviceDescription));
    }

    deleteRequest(deleteRequest: RequestDeletionInterface) {
        this.mqttClient.publish(Constants.TOPIC_REQUEST_DELETION, JSON.stringify(deleteRequest));
    }
}
