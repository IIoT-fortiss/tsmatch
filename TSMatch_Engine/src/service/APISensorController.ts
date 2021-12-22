/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */
import {DbContext} from "@coaty/core/db";
import {ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import {Subject} from "rxjs";
import {ThingRepository} from "../shared/repository/ThingRepository";
import {LocationRepository} from "../shared/repository/LocationRepository";
import {JSONUtil} from "../shared/util/JSONUtil";

export class APISensorController extends ThingSensorObservationObserverController {
    private _sensorsSubscription = new Subject();
    private _sensorsDeadvertise = new Subject();
    private _allSensorsSubscription = new Subject();
    private _dbCtx: DbContext;
    private sensorQueue = [];
    private isWorking = false;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Monitor information about changes in the currently registered sensors.
        this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            if (changeInfo.added.length !== 0) {
                changeInfo.added.forEach(sensor => {
                    this.sensorQueue.push(sensor);
                    if (!this.isWorking) {
                        this.isWorking = true;
                        this.observeSensors();
                    }
                });
            } else if (changeInfo.removed.length !== 0) {
                changeInfo.removed.forEach(sensor => this._sensorsDeadvertise.next(sensor["thing"]));
            }
        });
    }

    GetAllSensorsRaw(rawAllSensors) {
        rawAllSensors.subscribe(([topic, payload]) => {
            this._GetAllSensors(payload.toString());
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

    /**
     * Observe newly discovered sensors, get the location/placement of the sensors and
     * merge it with the sensor description and finally advertise the result
     */
    observeSensors() {
        let sensor = this.sensorQueue.pop();
        if (!sensor) {
            this.isWorking = false;
            return;
        }

        sensor = JSONUtil.linearize(sensor);
        // find location of this sensor
        LocationRepository.getFeatureOfInterest(this._dbCtx, sensor["thing_objectId"]).then(result => {
            if (result.length > 0) {
                const location = {
                    room: result[0]._fields[0],
                    floor: result[0]._fields[1],
                    building: {
                        name: result[0]._fields[2],
                        address: result[0]._fields[3],
                    },
                }

                // advertise the sensor and it's location
                const payload = {sensor, location};
                this._sensorsSubscription.next(payload);
                this.observeSensors();
            } else {
                this.sensorQueue.push(sensor);
                setTimeout(() => this.observeSensors(), 50);
            }
        });
    }

    /**
     * Get all the registered sensors
     * @param message
     */
    _GetAllSensors(message) {
        ThingRepository.getAllSensors(this._dbCtx).then(result => {
            result.forEach(sensorData => {
                let sensor = sensorData._fields[0].properties;

                // find the location info for each of the sensor
                LocationRepository.getFeatureOfInterest(this._dbCtx, sensor.parentObjectId).then(result => {
                    const location = {
                        room: result[0]._fields[0],
                        floor: result[0]._fields[1],
                        building: {
                            name: result[0]._fields[2],
                            address: result[0]._fields[3],
                        },
                    }

                    // publish the sensors along with their location
                    const payload = {sensor, location};
                    this._allSensorsSubscription.next(payload);
                });
            })
        });
        console.log("Request for all sensor available received !!");
    }
}
