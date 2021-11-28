/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * creates Sensor Thing controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {DbContext} from "@coaty/core/db";
import {ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import {modelTypes} from "../shared/models";
import {SensorEventHandler} from "../shared/eventhandler/SensorEventHandler";
import {GroupingRepository} from "../shared/repository/GroupingRepository";
import _ from "underscore";
import {Events} from "./Events";

export class SensorController extends ThingSensorObservationObserverController {
    public static observations;
    private dbContext: DbContext;
    private interval: NodeJS.Timeout;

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
                SensorEventHandler.sensorAddedEventHandler(this.communicationManager, this.runtime.newUuid(), this.dbContext, sensor);
            });
            changeInfo.removed.forEach(sensor => {
                SensorEventHandler.sensorDeletedEventHandler(this.communicationManager, this.runtime.newUuid(), this.dbContext, sensor);
            });
        });
    }

    // Observe new groupings and subscribing to related sensor observations
    private _observeAdvertiseLog() {
        let notProcessedGroupings = [];
        let aggregationGroups = [];

        this.communicationManager
            // Observe advertised event of type Database Change sent when a change in the DB collection grouping occurs
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                notProcessedGroupings = [];
                // get all groupings in the db
                GroupingRepository.getAllGroupings(this.dbContext).then(result => {
                    JSON.parse(JSON.stringify(result)).forEach(rawGrouping => {
                        let grouping = {
                            requestObjectId: rawGrouping._fields[0].properties.objectId,
                            sensorId: rawGrouping._fields[1].properties.objectId,
                            aggregationId: rawGrouping._fields[2].properties.aggregationId,
                            values: []
                        };

                        // create locations nodes based on the service request
                        switch (rawGrouping._fields[0].properties.Location) {
                            case "Per-building":
                                grouping["location"] = {
                                    building: {
                                        name: rawGrouping._fields[5],
                                        address: rawGrouping._fields[6],
                                    },
                                };
                                break;
                            case "Per-floor":
                                grouping["location"] = {
                                    floor: rawGrouping._fields[4],
                                    building: {
                                        name: rawGrouping._fields[5],
                                        address: rawGrouping._fields[6],
                                    },
                                }
                                break;
                            default:
                                grouping["location"] = {
                                    room: rawGrouping._fields[3],
                                    floor: rawGrouping._fields[4],
                                    building: {
                                        name: rawGrouping._fields[5],
                                        address: rawGrouping._fields[6],
                                    },
                                }
                        }

                        // detect groupings that are newly created
                        if (rawGrouping._fields[0].properties.isProcessed === true) {
                            if (!notProcessedGroupings.includes(grouping)) {
                                notProcessedGroupings.push(grouping);
                            }
                        } else {
                            notProcessedGroupings.push(grouping);
                        }
                    })

                    // aggregate the groupings that are not yet processed based on the
                    // service request id and aggregation id
                    aggregationGroups = _.groupBy(notProcessedGroupings, function (group) {
                        return group.requestObjectId + " - " + group.aggregationId;
                    })

                    if (aggregationGroups.length !== 0) {
                        for (const identifier in aggregationGroups) {
                            // mark the groupings as processed in the db
                            aggregationGroups[identifier].forEach(group => {
                                this.dbContext.callExtension("runQuery",
                                    `match (r:Request {objectId: $requestObjectId})<-[rel:USED_BY]-(s:Sensor {objectId: $sensorId})
                                set r.isProcessed=true`, {
                                        requestObjectId: group.requestObjectId,
                                        sensorId: group.sensorId
                                    });
                            });
                        }

                        // listen for the sensor observations for each of the grouping
                        this.sensorObservation$.subscribe(({obs, sensor}) => {
                            // parse into json
                            aggregationGroups = JSON.parse(JSON.stringify(aggregationGroups));
                            for (const identifier in aggregationGroups) {
                                // group sensor observation data based on the aggregation groups
                                aggregationGroups[identifier].forEach(grouping => {
                                    if (sensor.objectId == grouping.sensorId) {
                                        grouping.values.push(obs.result);
                                    }
                                });
                            }
                        });
                    }

                    clearInterval(this.interval);
                    this.interval = setInterval(() => {
                        const average = arr => arr.reduce((p, c) => p + c, 0) / arr.length;
                        // for each of the aggregation group, calculate the average observation values and publish them
                        for (const identifier in aggregationGroups) {
                            let values = [];
                            aggregationGroups[identifier].forEach((group, i) => {
                                values.push(average(group.values));
                                group.values = [];
                            });
                            Events._advertiseAverageObsResults(this.communicationManager, this.runtime.newUuid(), aggregationGroups[identifier], average(values), Date.now());
                        }
                    }, 5000);
                });
            });
    }
}

