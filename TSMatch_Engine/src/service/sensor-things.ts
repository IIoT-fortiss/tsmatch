/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates Sensor Thing controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {AdvertiseEvent} from "@coaty/core";
import {DbContext} from "@coaty/core/db";
import {Thing, ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import {Db} from "../shared/db";
import {DatabaseChange, modelTypes, ObservationResults} from "../shared/models";


export class SensorController extends ThingSensorObservationObserverController {
    public static observations;
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        // Observe sensors
        this.observeSensors();
        this._observeAdvertiseLog();
    }

    // Monitor information about changes in the currently registered sensors.
    observeSensors() {
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_SENSOR, sensor, true));
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_THING, sensor["thing"] as Thing, true));
            changeInfo.removed.forEach(sensor => this._dbCtx.deleteObjectsById(Db.COLLECTION_THING, sensor["thing"].objectId)),
                changeInfo.removed.forEach(sensor => this._dbCtx.deleteObjectsById(Db.COLLECTION_SENSOR, sensor.objectId));
            changeInfo.added.forEach(sensor => console.log("New Thing ", sensor["thing"].name as Thing));
            changeInfo.removed.forEach(sensor => console.log("Thing Deleted ", sensor["thing"].name as Thing));
        });
    }

    // Observe new groupings and subscribing to related sensor observations
    private _observeAdvertiseLog() {
        const notProcessedGroupings = [];
        let groupings = [];
        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                // console.log("A new grouping is observed: ", event.data.object);
                const status = event.data.object as DatabaseChange;
                // query DB collection grouping & select groupings that haven't been processed yet
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                    }))
                    .then(() => {
                        let exists = false;
                        if (status.hasLogChanged === false) {
                            groupings.forEach((group, index) => {
                                exists = false;
                                if (group.status === "processed") {
                                    for (const notProcessedGrouping of notProcessedGroupings) {
                                        if (notProcessedGrouping.objectId === group.objectId) {
                                            exists = true;
                                        }
                                    }

                                    if (!exists) {
                                        notProcessedGroupings.push(group);
                                        this._dbCtx.updateObjectProperty("grouping", group.objectId, "status", "processed");
                                        for (const gr of group.grouping) {
                                            gr.values = [];
                                        }
                                    }
                                }
                            });
                        } else {
                            groupings.forEach((group, index) => {
                                exists = false;
                                if (group.status === "not_processed" && group.name !== "groupingNotPossible") {
                                    for (const notProcessedGrouping of notProcessedGroupings) {
                                        if (notProcessedGrouping.objectId === group.objectId) {
                                            exists = true;
                                        }
                                    }

                                    if (!exists) {
                                        notProcessedGroupings.push(group);
                                        this._dbCtx.updateObjectProperty("grouping", group.objectId, "status", "processed");
                                        for (const gr of group.grouping) {
                                            gr.values = [];
                                        }
                                    }
                                }
                            });
                        }
                    })
                    // Subscribe to sensor observations with sensor ObjectID matching the one in the grouping
                    .then(() => {
                        if (notProcessedGroupings.length !== 0) {
                            this.sensorObservation$.subscribe(({obs, sensor}) => {
                                for (const notProcessedGrouping of notProcessedGroupings) {
                                    for (const grouping of notProcessedGrouping.grouping) {
                                        grouping.sensorObjectId.includes(sensor.objectId) === true ? grouping.values.push(obs.result)
                                            : "";
                                    }
                                }
                            });
                        }
                    });
            });

        setInterval(() => {
            for (const grouping of notProcessedGroupings) {
                grouping.grouping.forEach((group, i) => {
                    const average = arr => arr.reduce((p, c) => p + c, 0) / arr.length;
                    this._dbCtx.findObjectById("grouping", grouping.objectId.toString())
                        .then(val => {
                            if (group.values.length !== 0 && val !== undefined) {
                                this._advertiseAverageObsResults(group, average(group.values), grouping.parentObject, Date.now());
                            }
                            group.values = [];
                        });
                });
            }
        }, 1000);

    }

    // advertize observation values
    private _advertiseAverageObsResults(gr, res, id, time) {
        const obs: ObservationResults = {
            name: "observationResults",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: gr,
            parentObjectId: id,
            results: res,
            timestamp: time,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(obs));
    }
}

