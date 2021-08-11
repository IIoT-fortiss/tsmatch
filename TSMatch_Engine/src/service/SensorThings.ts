/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates Sensor Thing controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {AdvertiseEvent} from "@coaty/core";
import {DbContext} from "@coaty/core/db";
import {ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import {modelTypes, ObservationResults} from "../shared/models";
import {SensorEventHandler} from "../shared/eventhandler/SensorEventHandler";
import {GroupingRepository} from "../shared/repository/GroupingRepository";
import _ from "underscore";

export class SensorController extends ThingSensorObservationObserverController {
    public static observations;
    private dbContext: DbContext;

    onInit() {
        super.onInit();
        this.dbContext = new DbContext(this.runtime.databaseOptions["neo4j"]);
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
            changeInfo.added.forEach(sensor => {
                SensorEventHandler.sensorAddedEventHandler(this.dbContext, sensor);
            });
            changeInfo.removed.forEach(sensor => {
                SensorEventHandler.sensorDeletedEventHandler(this.dbContext, sensor);
            });
        });
    }

    // Observe new groupings and subscribing to related sensor observations
    private _observeAdvertiseLog() {
        let notProcessedGroupings = [];
        let aggregationGroups = [];

        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                // query DB collection grouping & select groupings that haven't been processed yet
                GroupingRepository.getNonProcessedGroupings(this.dbContext).then(result => {
                    JSON.parse(JSON.stringify(result)).forEach(grouping => {
                        notProcessedGroupings.push({
                            requestObjectId: grouping._fields[0].properties.objectId,
                            sensorObjectId: grouping._fields[1].properties.objectId,
                            aggregationId: grouping._fields[2].properties.aggregationId,
                            values: []
                        });
                    });

                    aggregationGroups = _.groupBy(notProcessedGroupings, function (group) {
                        return group.requestObjectId + " - " + group.aggregationId;
                    })

                    if (aggregationGroups.length !== 0) {
                        for (const identifier in aggregationGroups) {
                            aggregationGroups[identifier].forEach(group => {
                                this.dbContext.callExtension("runQuery",
                                    `match (r:Request {objectId: $requestObjectId})<-[rel:USED_BY]-(s:Sensor {objectId: $sensorObjectId})
                                set rel.isProcessed=true`, {
                                        requestObjectId: group.requestObjectId,
                                        sensorObjectId: group.sensorObjectId
                                    });
                            })
                        }

                        this.sensorObservation$.subscribe(({obs, sensor}) => {
                            // parse into json
                            aggregationGroups = JSON.parse(JSON.stringify(aggregationGroups));
                            for (const identifier in aggregationGroups) {
                                aggregationGroups[identifier].forEach(grouping => {
                                    if (sensor.objectId == grouping.sensorObjectId) {
                                        grouping.values.push(obs.result);
                                    }
                                });
                            }
                        });
                    }

                    setInterval(() => {
                        for (const identifier in aggregationGroups) {
                            aggregationGroups[identifier].forEach((group, i) => {
                                const average = arr => arr.reduce((p, c) => p + c, 0) / arr.length;
                                this._advertiseAverageObsResults(aggregationGroups[identifier],
                                    average(group.values), Date.now());
                                group.values = [];
                            });
                        }
                    }, 5000);
                });
            });
    }

    // advertize observation values
    private _advertiseAverageObsResults(grouping, observationResults, timestamp) {
        const obs: ObservationResults = {
            name: "observationResults",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: grouping,
            results: observationResults,
            timestamp: timestamp,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(obs));
    }
}

