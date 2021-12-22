/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {Controller} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {Subject} from "rxjs";


/**
 * Generate a service request based on user input then advertize it as object request
 */
export class RawController extends Controller {

    private _rawSubject = new Subject();
    private _deleteRequest = new Subject();
    private _AllDiscoveredSensors = new Subject();

    onInit() {
        super.onInit();
        if (!process.env.TOPIC_DISCOVERY && !process.env.TOPIC_OBSERVATION && !process.env.TOPIC_REQUEST && !process.env.TOPIC_RESPONSE) {
            NodeUtils.logError(new Error("Missing MQTT topics"), "MQTT topics not specified.");
            process.exit(1);
        }
    }

    /**
     * Subscribe to service request, service request deletion and discovering all sensors topics
     */
    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this.communicationManager
            .observeRaw(process.env.TOPIC_REQUEST)
            .subscribe(topicWithPayload => this._rawSubject.next(topicWithPayload));
        this.communicationManager
            .observeRaw(process.env.TOPIC_DELETE_REQUEST)
            .subscribe(topicWithPayload => this._deleteRequest.next(topicWithPayload));
        this.communicationManager
            .observeRaw(process.env.TOPIC_REQUEST_DISCOVERY_ALL)
            .subscribe(topicWithPayload => this._AllDiscoveredSensors.next(topicWithPayload));
    }

    get AllDiscoveredSensors() {
        return this._AllDiscoveredSensors.asObservable();
    }

    get deleteRequestObservable() {
        return this._deleteRequest.asObservable();
    }

    get rawObservable() {
        return this._rawSubject.asObservable();
    }

    /**
     * Subscribe to the raw response topic and advertise the messages
     * @param rawResponse
     */
    registerResponse(rawResponse) {
        rawResponse.subscribe((response) => {
            this.communicationManager
                .publishRaw(process.env.TOPIC_RESPONSE, JSON.stringify(response));
        });
    }

    /**
     * Subscribe to the sensor observation topic and advertise the messages
     * @param rawResults
     */
    registerResults(rawResults) {
        rawResults.subscribe((results) => {
            this.communicationManager
                .publishRaw(process.env.TOPIC_OBSERVATION, JSON.stringify(results));
        });
    }

    /**
     * Subscribe to the sensor discovery topic and advertise the messages
     * @param rawSensorDiscovery
     */
    registerSensorDiscovery(rawSensorDiscovery) {
        rawSensorDiscovery.subscribe((sensorDiscovery) => {
            console.log("Sensor discovered");
            this.communicationManager
                .publishRaw(process.env.TOPIC_DISCOVERY, JSON.stringify(sensorDiscovery));
        });
    }

    /**
     * Subscribe to the sensor deadvertisement topic and advertise the messages
     * @param rawSensorDeadvertise
     */
    registerSensorDeadvertize(rawSensorDeadvertise) {
        rawSensorDeadvertise.subscribe((sensorDeadvertize) => {
            console.log("Sensor deadvertised");
            this.communicationManager
                .publishRaw(process.env.TOPIC_DEADVERTIZE, JSON.stringify(sensorDeadvertize));
        });
    }

    /**
     * Subscribe to the topic which all the sensors are published at once and advertise the messages
     * @param rawAllSensorDiscovery
     */
    registerAllSensorDiscovery(rawAllSensorDiscovery) {
        rawAllSensorDiscovery.subscribe((allSensorDiscovery) => {
            console.log("All available sensor published ");
            this.communicationManager
                .publishRaw(process.env.TOPIC_RESPONSE_DISCOVERY_ALL, JSON.stringify(allSensorDiscovery));
        });
    }
}
