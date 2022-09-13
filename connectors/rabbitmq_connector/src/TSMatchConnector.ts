/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Creates an MQTT client to connect the IIoT Lab gateway and
 * connects the gateway to the efpf broker
 */

import * as mqtt from 'mqtt';
import {MqttClient} from "mqtt";
import EFPFConnector from "./EFPFConnector";

/**
 * Connect to the IIoT Lab gateway and publish discovery, deadvertisement,
 * observation and responses received from TSMatch to the EFPF broker
 */
export default class TSMatchConnector {
    tsmatchClient: MqttClient; // mqtt client to connect to the gateway
    efpfConnector: EFPFConnector; // efpf connector

    constructor() {
        // connect to the gateway
        this.tsmatchClient = mqtt.connect(process.env.BROKER_URL, {
            username: process.env.BROKER_USERNAME,
            password: process.env.BROKER_PASSWORD,
            clientId: "tsmatch_connector"
        });

        this.tsmatchClient.on("connect", this.onConnect);
        this.tsmatchClient.on("message", this.onMessage);
    }

    /**
     * Runs when the client first connects to the gateway
     */
    onConnect = () => {
        console.log("Successfully connected to the IIoT Lab gateway!");

        // subscribe to all required topics
        this.tsmatchClient.subscribe(process.env.TOPIC_DISCOVERY);
        this.tsmatchClient.subscribe(process.env.TOPIC_DEADVERTIZE);
        this.tsmatchClient.subscribe(process.env.TOPIC_OBSERVATION);
        this.tsmatchClient.subscribe(process.env.TOPIC_RESPONSE);
        this.tsmatchClient.subscribe(process.env.TOPIC_RESPONSE_DISCOVERY_ALL);
    }

    /**
     * Runs when a message from TSMatch is received and forwards it to the efpf broker
     * @param topic
     * @param payload
     */
    onMessage = (topic, payload) => {
        switch (topic) {
            // captures messages published to the following topics and forward them to the efpf broker
            case process.env.TOPIC_DISCOVERY:
                this.efpfConnector.discovery(payload);
                break;
            case process.env.TOPIC_DEADVERTIZE:
                this.efpfConnector.deadvertize(payload);
                break;
            case process.env.TOPIC_OBSERVATION:
                this.efpfConnector.observation(payload);
                break
            case process.env.TOPIC_RESPONSE:
                this.efpfConnector.response(payload);
                break;
            case process.env.TOPIC_RESPONSE_DISCOVERY_ALL:
                this.efpfConnector.discoveryAllResponse(payload);
                break
        }
    }

    /**
     * Runs when a new service request is sent via efpf broker and forwards it to the TSMatch
     * @param payload: service request
     */
    request(payload) {
        this.tsmatchClient.publish(process.env.TOPIC_REQUEST, payload.toString());
    }

    /**
     * Runs when a request for deleting a service request is sent via efpf broker and forwards it to the TSMatch
     * @param payload: request id to delete
     */
    deleteRequest(payload) {
        this.tsmatchClient.publish(process.env.TOPIC_DELETE_REQUEST, payload.toString());
    }

    /**
     * Runs when a request to get all available IoT things is sent via efpf broker and forwards it to the TSMatch
     * @param payload
     */
    requestDiscoveryAll(payload) {
        this.tsmatchClient.publish(process.env.TOPIC_REQUEST_DISCOVERY_ALL, payload.toString());
    }

    setEfpfConnector(efpfConnector: EFPFConnector) {
        this.efpfConnector = efpfConnector;
    }
}
