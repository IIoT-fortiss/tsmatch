/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates Sensor Thing controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { AdvertiseEvent} from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import { Thing, ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Db } from "../shared/db";
import {modelTypes,  ObservationResults } from "../shared/models";




export class SensorController extends ThingSensorObservationObserverController {
    public static  observations;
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

    // onCommunicationManagerStopping() {
    //     super.onCommunicationManagerStopping();
    //     // this._sensorsSubscription?.unsubscribe();
    // }

    observeSensors() {
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_SENSOR, sensor, true));
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_THING, sensor["thing"] as Thing, true));
            changeInfo.added.forEach(sensor => console.log("New sensor ", sensor["thing"] as Thing));
        });
    }
    private _observeAdvertiseLog() {
        let j = 0;
        console.log("_observeAdvertiseLog");
        const notProcessedGroupings = [];
        let groupings = [];
        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                console.log("A new grouping is observed: ");
                // query DB collection grouping & select groupings that haven't been processed yet
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                    }))
                    .then(() => {
                        console.log(groupings);
                        groupings.forEach((group, index) => {
                             if (group.status === "not_processed" && group.name !== "groupingNotPossible") {
                                console.log("calculating observation proceded");
                                notProcessedGroupings.push(group);
                                this._dbCtx.updateObjectProperty("grouping", group.objectId, "status", "processed");
                                for (const gr of group.grouping) {
                                    gr.values = [];
                                }
                            }
                        });
                    })
                    // Subscribe to sensor observations with sensor ObjectID matching the one in the grouping
                    .then(() => {
                        if (notProcessedGroupings.length !== 0) {
                            let i = 0;
                            // console.log("flength of the not processed grouping: ", notProcessedGroupings.length );
                            this.sensorObservation$.subscribe(({ obs, sensor }) => {
                            console.log(i, " ------- observation", obs.result );
                            for (const notProcessedGrouping of notProcessedGroupings) {
                                // console.log("notProcessedGrouping", notProcessedGrouping);
                                for (const grouping of notProcessedGrouping.grouping) {
                                    // console.log("grouping: ", grouping);
                                    grouping.sensorObjectId.includes(sensor.objectId) === true ? grouping.values.push( obs.result)
                                    : console.log (" ");
                                }
                            }
                        });
                            i++;
                    }
                });
            });

        setInterval(() => {
                for (const grouping of notProcessedGroupings) {
                    grouping.grouping.forEach( (group, i) => {
                        const average = arr => arr.reduce( ( p, c ) => p + c, 0 ) / arr.length;
                        console.log("average value in groupping in", grouping.objectId );
                        this._dbCtx.findObjectById("grouping", grouping.objectId.toString())
                        .then(val => {
                            if (group.values.length !== 0  && val !== undefined) {
                                this._advertiseAverageObsResults(group, average(group.values), grouping.parentObject );
                                console.log(j++, "average value in groupping is : ", average(group.values));
                            }
                            group.values = [];
                        });
                        // && this._dbCtx.findObjectById("grouping", group.objectId
                        // if (group.values.length !== 0  && vals !== undefined) {
                        //     this._advertiseAverageObsResults(group, average(group.values), grouping.parentObject );
                        //     console.log(j++, "average value in groupping is : ", average(group.values));
                        // }
                        // group.values = [];
                    });
                }
        }, 2000);

    }
    private _advertiseAverageObsResults( gr , res, id ) {
        const obs: ObservationResults = {
            name: "observationResults",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: gr,
            parentObjectId: id,
            results: res,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(obs));
    }
}

