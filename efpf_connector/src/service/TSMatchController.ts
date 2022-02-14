/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {Controller} from "@coaty/core";
import {Subject} from "rxjs";


/**
 * Generate a service request based on user input then advertize it as object request
 */
export class TSMatchController extends Controller {
    serviceRequest;
    private _response = new Subject();
    private _results = new Subject();
    private _sensorsSubscription = new Subject();
    private _sensorsDeadvertise = new Subject();
    private _allSensorsSubscription = new Subject();

    onInit() {
        super.onInit();
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // subscribe to thing discovery, deadvertisement and observation topics
        this.communicationManager
            .observeRaw(process.env.TOPIC_DISCOVERY)
            .subscribe(discoveredSensor => {
                this._sensorsSubscription.next(JSON.parse(discoveredSensor[1].toString()));
            });

        this.communicationManager
            .observeRaw(process.env.TOPIC_DEADVERTIZE)
            .subscribe(deadvertisedSensor => {
                this._sensorsDeadvertise.next(JSON.parse(deadvertisedSensor[1].toString()));
            });

        this.communicationManager
            .observeRaw(process.env.TOPIC_OBSERVATION)
            .subscribe(observation => {
                this._results.next(JSON.parse(observation[1].toString()));
            });
    }

    /**
     * Subscribe to service request and response topics and advertise them
     * @param rawObs
     */
    registerRaw(rawObs) {
        rawObs.subscribe(([topic, payload]) => {
            this.communicationManager
                .publishRaw(process.env.TOPIC_REQUEST, payload.toString());
        });

        this.communicationManager
            .observeRaw(process.env.TOPIC_RESPONSE)
            .subscribe(response => {
                this._response.next(JSON.parse(response[1].toString()));
            });
    }

    /**
     * Subscribe to service request deletion topic and advertise them
     * @param rawUnsubscribeRaw
     */
    unsubscribeRequestRaw(rawUnsubscribeRaw) {
        rawUnsubscribeRaw.subscribe(([topic, payload]) => {
            this.communicationManager
                .publishRaw(process.env.TOPIC_DELETE_REQUEST, JSON.stringify(payload));
        });
    }

    get responseObservable() {
        return this._response.asObservable();
    }

    get resultsObservable() {
        return this._results.asObservable();
    }

    /**
     * Subscribe to sensor list request and response topics and re-advertise them
     * @param rawAllSensors
     * @constructor
     */
    GetAllSensorsRaw(rawAllSensors) {
        rawAllSensors.subscribe(([topic, payload]) => {
            this.communicationManager
                .publishRaw(process.env.TOPIC_REQUEST_DISCOVERY_ALL, JSON.stringify(payload));
        });

        this.communicationManager
            .observeRaw(process.env.TOPIC_RESPONSE_DISCOVERY_ALL)
            .subscribe(data => {
                this._allSensorsSubscription.next(JSON.parse(data[1].toString()))
            });
    }

    get sensorDeadvertisedObservable() {
        return this._sensorsDeadvertise.asObservable();
    }

    get sensorDiscoveryObservable() {
        return this._sensorsSubscription.asObservable();
    }

    get allSensorDiscoveryObservable() {
        return this._allSensorsSubscription.asObservable();
    }
}
