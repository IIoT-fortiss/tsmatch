/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Creates an MQTT client to connect the EFPF broker and
 * connects EFPF broker to the IIoT Lab Gateway
 */

import * as mqtt from 'mqtt';
import * as fs from 'fs';
import * as path from 'path';
import {MqttClient} from "mqtt";
import TSMatchConnector from "./TSMatchConnector";


/**
 * Connect to the EFPF broker and publish requests to the IIoT Lab Gateway and
 * publish responses, observations from the gateway to the EFPF broker
 */
export default class EFPFConnector {
    efpfClient: MqttClient; // mqtt client to connect to the EFPF broker
    tsmatchConnector: TSMatchConnector; // tsmatch connector

    constructor() {
        // connect to the efpf broker using an ssl certificate
        let CERT = fs.readFileSync(path.resolve("./cacert-2022-03-29.pem"));
        this.efpfClient = mqtt.connect(process.env.BROKER_URL_EXTERNAL, {
            username: process.env.BROKER_USERNAME_EXTERNAL,
            password: process.env.BROKER_PASSWORD_EXTERNAL,
            rejectUnauthorized: false,
            cert: CERT,
            protocol: "mqtts",
            clientId: "rabbitmq_connector"
        });

        this.efpfClient.on("connect", this.onConnect);
        this.efpfClient.on("message", this.onMessage);
    }

    /**
     * Runs when the mqtt client first connects to the EFPF broker
     */
    onConnect = () => {
        console.log("Successfully connected to the EFPF broker!");

        // subscribe to all required topics
        this.efpfClient.subscribe(process.env.TOPIC_REQUEST);
        this.efpfClient.subscribe(process.env.TOPIC_REQUEST_DISCOVERY_ALL);
        this.efpfClient.subscribe(process.env.TOPIC_DELETE_REQUEST);
    }

    /**
     * Runs when a message is published to one of the subscribed topics
     * @param topic
     * @param payload
     */
    onMessage = (topic, payload) => {
        // EFPF uses RabbitMQ MQTT broker and "." chars auto converted to "/"
        // convert them back to "."
        topic = topic.replace(/\//g, ".");
        switch (topic) {
            // forward service requests to the tsmatch broker
            case process.env.TOPIC_REQUEST:
                this.tsmatchConnector.request(payload);
                break;
            case process.env.TOPIC_REQUEST_DISCOVERY_ALL:
                this.tsmatchConnector.requestDiscoveryAll(payload);
                break;
            case process.env.TOPIC_DELETE_REQUEST:
                this.tsmatchConnector.deleteRequest(payload);
                break
        }
    }

    /**
     * Runs when a new IoT thing is discovered and forwards it to the efpf broker
     * @param payload: iot thing description
     */
    discovery(payload) {
        this.efpfClient.publish(process.env.TOPIC_DISCOVERY, payload.toString());
    }

    /**
     * Runs when an IoT thing is deadvertized/removed and forwards it to the efpf broker
     * @param payload: iot thing description
     */
    deadvertize(payload) {
        this.efpfClient.publish(process.env.TOPIC_DEADVERTIZE, payload.toString());
    }

    /**
     * Runs when a new observation data is received from the tsmatch and forwards it to the efpf broker
     * @param payload: observation data
     */
    observation(payload) {
        this.efpfClient.publish(process.env.TOPIC_OBSERVATION, payload.toString());
    }

    /**
     * Runs when a response that contains all the available IoT things received and forwards it to the efpf broker
     * @param payload
     */
    discoveryAllResponse(payload) {
        this.efpfClient.publish(process.env.TOPIC_RESPONSE_DISCOVERY_ALL, payload.toString());
    }

    /**
     * Runs when a response to a service request is received and forwards it to the efpf broker
     * @param payload
     */
    response(payload) {
        this.efpfClient.publish(process.env.TOPIC_RESPONSE, payload.toString());
    }

    setTSMatchConnector(tsmatchConnector: TSMatchConnector) {
        this.tsmatchConnector = tsmatchConnector;
    }
}
