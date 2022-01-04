/**
 * Copyright (C) 2022 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Allows to interact with the TSMatch
 */

import * as mqtt from 'mqtt';
import * as Constants from './constant/Constants';
import ServiceRequestInterface from "./interface/ServiceRequestInterface";
import ThingService from "./service/ThingService";
import RequestService from "./service/RequestService";
import RequestDeletionInterface from "./interface/RequestDeletionInterface";

/**
 * This class provides methods that represents all the functionalities of the TSMatch
 * It uses an MQTT client to connect to the TSMatch software and therefore require connection parameters
 */
export default class TSMatchConnector {
    private readonly mqttClient: mqtt.MqttClient;
    private isConnected: boolean;

    // Callback functions that are triggered after a specific event occurs,
    // e.g. when a new thing is discovered, must be provided by the user
    private thingAddedCallback: CallableFunction | undefined;
    private thingRemovedCallback: CallableFunction | undefined;
    private getAllThingCallback: CallableFunction | undefined;
    private serviceResponseCallback: CallableFunction | undefined;
    private observationReceivedCallback: CallableFunction | undefined;

    // service classes that are used to interact with the TSMatch software
    private thingService: ThingService | null;
    private requestService: RequestService | null;

    /**
     * Connect to the given mqtt broker
     * @param connectionParameters: mqtt broker connection parameters
     * @param onTSMatchConnect: the function that is going to be triggered after a connection attempt
     */
    constructor(connectionParameters: any, onTSMatchConnect: CallableFunction) {
        // try to connect to the given mqtt broker
        this.mqttClient = mqtt.connect(connectionParameters.url, connectionParameters.options);

        // capture mqtt events and trigger respective methods
        this.mqttClient.on("connect", () => this.onMQTTConnect(onTSMatchConnect));
        this.mqttClient.on("message", (topic, payload) => this.onMQTTMessage(topic, payload));
        this.mqttClient.on("error", (error => this.onMQTTError(error, onTSMatchConnect)));
        this.mqttClient.on("disconnect", (() => this.onMQTTDisconnect()));

        this.thingService = null;
        this.requestService = null;

        this.isConnected = false;
    }

    /**
     * Runs when the mqtt connection is established
     * @param onTSMatchConnect: the function to trigger, it is provided by a user
     */
    onMQTTConnect(onTSMatchConnect: CallableFunction) {
        console.log("Connected to the TSMatch broker.");

        // subscribe to required mqtt topics that TSMatch uses it to communicate with the outside world
        this.mqttClient.subscribe(Constants.TOPIC_DISCOVERY);
        this.mqttClient.subscribe(Constants.TOPIC_DEADVERTISEMENT);
        this.mqttClient.subscribe(Constants.TOPIC_RESPONSE_ALL_THINGS);
        this.mqttClient.subscribe(Constants.TOPIC_SERVICE_RESPONSE);
        this.mqttClient.subscribe(Constants.TOPIC_OBSERVATION);

        // initialize service classes
        this.thingService = new ThingService(this.mqttClient);
        this.requestService = new RequestService(this.mqttClient);

        this.isConnected = true;

        // trigger the user function after a successful connect operation
        onTSMatchConnect(true);
    }

    /**
     * Runs when a message is captured over mqtt
     * @param topic
     * @param payload
     */
    onMQTTMessage(topic: String, payload: Buffer) {
        // based on the topic, trigger the respective user-provided function
        switch (topic) {
            case Constants.TOPIC_SERVICE_RESPONSE:
                if (this.serviceResponseCallback != undefined) {
                    this.serviceResponseCallback(payload);
                }
                break;
            case Constants.TOPIC_RESPONSE_ALL_THINGS:
                if (this.getAllThingCallback != undefined) {
                    this.getAllThingCallback(payload);
                }
                break;
            case Constants.TOPIC_DISCOVERY:
                if (this.thingAddedCallback != undefined) {
                    this.thingAddedCallback(payload);
                }
                break;
            case Constants.TOPIC_DEADVERTISEMENT:
                if (this.thingRemovedCallback != undefined) {
                    this.thingRemovedCallback(payload);
                }
                break;
            case Constants.TOPIC_OBSERVATION:
                if (this.observationReceivedCallback != undefined) {
                    this.observationReceivedCallback(payload);
                }
                break;
        }
    }

    /**
     * Runs when an error occurred during mqtt connect operation
     * @param error: error message
     * @param onTSMatchConnectionError: the user-provided function to call after a connection attempt
     */
    onMQTTError(error: any, onTSMatchConnectionError: CallableFunction) {
        console.error(JSON.stringify(error));
        this.isConnected = false;
        onTSMatchConnectionError(false);
    }

    /**
     * Runs when the client is disconnected from the mqtt broker
     */
    onMQTTDisconnect() {
        console.log("Disconnected from the TSMatch");
        this.isConnected = false;
    }

    /**
     * Subscribes to thing discovery events and triggers the given function with the newly discovered thing
     * @param callback: function to trigger when a new thing is discovered
     */
    subscribeThingDiscovery(callback: CallableFunction) {
        if (this.checkConnection()) {
            this.thingAddedCallback = callback;
            console.log("Subscribed to thing discovery");
        }
    }

    /**
     * Subscribes to thing removed events and triggers the given function with the newly removed thing
     * @param callback
     */
    subscribeThingRemoval(callback: CallableFunction) {
        if (this.checkConnection()) {
            this.thingRemovedCallback = callback;
            console.log("Subscribed to thing removal");
        }
    }

    /**
     * Unsubscribe from thing discovery events
     */
    unSubscribeThingDiscovery() {
        if (this.checkConnection()) {
            this.thingAddedCallback = undefined;
            console.log("Unsubscribed to thing discovery");
        }
    }

    /**
     * Unsubscribe from thing removal events
     */
    unSubscribeThingRemoval() {
        if (this.checkConnection()) {
            this.thingRemovedCallback = undefined;
            console.log("Unsubscribed to thing removal");
        }
    }

    /**
     * Request all available things and trigger the given function with the available things
     * @param callback
     */
    requestAllThings(callback: CallableFunction) {
        if (this.checkConnection()) {
            console.log("Getting all available things...");
            if (this.thingService != null) {
                this.getAllThingCallback = callback;
                this.thingService.requestAllThings();
            }
        }
    }

    /**
     * Create a new service request based on the given service description
     * @param requestDescription: service request description
     * @param responseCallback: function to trigger when receiving a response
     * @param observationCallback: function to trigger after receiving an observation
     */
    serviceRequest(requestDescription: ServiceRequestInterface, responseCallback: CallableFunction, observationCallback: CallableFunction) {
        if (this.checkConnection()) {
            if (this.requestService != null) {
                this.serviceResponseCallback = responseCallback;
                this.observationReceivedCallback = observationCallback;
                this.requestService.request(requestDescription);
            }
        }
    }

    /**
     * Delete a given service request
     * @param deleteRequest: service request deletion
     */
    deleteRequest(deleteRequest: RequestDeletionInterface) {
        if (this.checkConnection() && this.requestService != null) {
            this.requestService.deleteRequest(deleteRequest);
            console.log("Delete request is sent.");
        }
    }

    /**
     * Check if the client is connected to the TSMatch
     * @returns: true if connected, false otherwise
     */
    checkConnection(): boolean {
        if (this.isConnected) {
            return true;
        }

        console.error("Client is not connected to the TSMatch!");
        return false;
    }
}
