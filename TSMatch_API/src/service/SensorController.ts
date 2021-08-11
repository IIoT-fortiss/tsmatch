/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */
import {DbContext} from "@coaty/core/db";
import {ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import {Subject} from "rxjs";
import {ThingRepository} from "../shared/repository/ThingRepository";
import {LocationRepository} from "../shared/repository/LocationRepository";

export class SensorController extends ThingSensorObservationObserverController {
    private _sensorsSubscription = new Subject();
    private _sensorsDeadvertize = new Subject();
    private _allSensorsSubscription = new Subject();
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Observe sensors
        this.observeSensors();
        // this.observeDeadvertizedSensors();
    }

    GetAllSensorsRaw(rawAllSensors) {
        rawAllSensors.subscribe(([topic, payload]) => {
            this._GetAllSensors(payload.toString());
        });
    }

    get sensorDeadvertizedObservable() {
        return this._sensorsDeadvertize.asObservable();
    }

    get sensorDiscoveryObservable() {
        return this._sensorsSubscription.asObservable();
    }

    get allSensorDiscoveryObservable() {
        return this._allSensorsSubscription.asObservable();
    }

    observeSensors() {
        let locations = [];
        this._dbCtx.findObjects("feature")
            .then(iterator => iterator.forBatch(feature => {
                locations = feature;
            }));
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            if (changeInfo.added.length !== 0) {
                changeInfo.added.forEach(sensor => {
                    locations.forEach(location => {
                        if (location.parentObjectId === sensor["thing"].objectId) {
                            const payload = {sensor, location};
                            this._sensorsSubscription.next(payload);
                        }
                    });
                });
            } else if (changeInfo.removed.length !== 0) {
                changeInfo.removed.forEach(sensor => this._sensorsDeadvertize.next(sensor["thing"]));
            }
        });
    }

    _GetAllSensors(message) {
        ThingRepository.getAllSensors(this._dbCtx).then(result => {
            result.forEach(sensorData => {
                let sensorObject = sensorData._fields[0].properties;
                LocationRepository.getFeatureOfInterest(this._dbCtx, sensorObject.parentObjectId).then(result => {
                    const location = {
                        room: result[0]._fields[0],
                        floor: result[0]._fields[1],
                        building: {
                            name: result[0]._fields[2],
                            address: result[0]._fields[3],
                        },
                    }
                    const payload = {location, sensorObject};
                    this._allSensorsSubscription.next(payload);
                });
            })
        });
        console.log("Request for all sensor available received !!");
    }
}
