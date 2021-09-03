/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates task controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {DbContext} from "@coaty/core/db";

import {AdvertiseEvent, ObjectCacheController} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {DatabaseChange, modelTypes, ServiceTaskRequest} from "../shared/models";
import {LocationRepository} from "../shared/repository/LocationRepository";

import * as matching from "./MatchingFunctions";
import _ from "underscore";


export class TaskController extends ObjectCacheController<ServiceTaskRequest> {
    private dbContext: DbContext;

    onInit() {
        super.onInit();
        this.dbContext = new DbContext(this.runtime.databaseOptions["neo4j"]);
        this._advertiseGroupingOnRestart();
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeAdvertiseServiceDescription();
    }

    // observe service request and creating grouping based on the service requirements
    private _observeAdvertiseServiceDescription() {
        this.communicationManager
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_SERVICE_DESCRIPTION)
            .subscribe(event => {
                const serviceDescription = event.data.object as ServiceTaskRequest;
                NodeUtils.logInfo("service event observed");

                let sensorGroupingPromise;
                switch (serviceDescription.Location) {
                    case "Per-building":
                        sensorGroupingPromise = LocationRepository.getSensorsByBuilding(this.dbContext);
                        break;
                    case "Per-floor":
                        sensorGroupingPromise = LocationRepository.getSensorsByFloor(this.dbContext);
                        break;
                    case "Per-room":
                        sensorGroupingPromise = LocationRepository.getSensorsByRoom(this.dbContext);
                        break
                    default:
                        sensorGroupingPromise = LocationRepository.getSensorsByDevice(this.dbContext);
                }

                sensorGroupingPromise.then(result => {
                    let groupedSensorList = [];
                    for (let element of result) {
                        let sensorWithFeatureOfInterest = {};
                        for (let index in element._fields) {
                            sensorWithFeatureOfInterest[element.keys[index]] = element._fields[index];
                        }
                        groupedSensorList.push(sensorWithFeatureOfInterest);
                    }

                    matching.findMeasurementType(serviceDescription, this.dbContext).then(measurementType => {
                        let matchingResultList = matching.matchBasedOnTFidF(measurementType, groupedSensorList);
                        let grouping = _.groupBy(matchingResultList, function (group) {
                            switch (serviceDescription.Location) {
                                case "Per-building":
                                    return group.buildingAddress;
                                case "Per-floor":
                                    return group.buildingAddress + "-" + group.floorName;
                                case "Per-room":
                                    return group.buildingAddress + "-" + group.floorName + "-" + group.roomName;
                                default:
                                    return group.buildingAddress + "-" + group.floorName + "-" + group.roomName + "-" + group.sensor.properties.parentObjectId;
                            }
                        });

                        if (Object.keys(grouping).length === 0) {
                            console.warn("Grouping is not possible!");
                            // create relations to taxonomy nodes
                            this.dbContext.callExtension("runQuery",
                                `match (r:Request {objectId: $requestObjectId})
                        match (t1:Taxonomy {name: $measurementAspect})
                        match (t2:Taxonomy {name: $domain})
                        merge (r)-[:INFLUENCED_BY]->(t1)
                        merge (r)-[:INFLUENCED_BY]->(t2)`, {
                                    requestObjectId: serviceDescription.objectId,
                                    measurementAspect: serviceDescription.monitoringAspectDetail,
                                    domain: serviceDescription.domainDetail,
                                }).then(result => {
                                console.info(`Created relation between taxonomy nodes and request ${serviceDescription.objectId}.`);
                            })
                            this._advertiseDatabaseChange();
                        } else {
                            let aggregationId = 1;
                            let groupingCounter = 0;
                            for (let key in grouping) {
                                for (let sensorObject of grouping[key]) {
                                    this.dbContext.callExtension("runQuery",
                                        `match (s:Sensor {objectId: $sensorId})
                                match (r:Request {objectId: $requestObjectId})
                                merge (s)-[rel:USED_BY {aggregationId: $aggregationId, isProcessed: false}]->(r)
                                return s,r,rel`, {
                                            sensorId: sensorObject.sensor.properties.objectId,
                                            requestObjectId: serviceDescription.objectId,
                                            aggregationId: aggregationId
                                        }).then(result => {
                                        groupingCounter++;
                                        if (groupingCounter === Object.keys(grouping).length) {
                                            this._advertiseDatabaseChange();
                                        }
                                    }).catch(error => {
                                        console.log("Error during creation of relations between request node and sensor node: ", error);
                                    })
                                }
                                aggregationId++;
                            }

                            console.info(`Grouping is successful! Relations between sensors and request ${serviceDescription.objectId} is created.`);
                            this.dbContext.callExtension("runQuery",
                                `match (r:Request {objectId: $requestObjectId})
                        match (t1:Taxonomy {name: $measurementType})
                        match (t2:Taxonomy {name: $measurementAspect})
                        match (t3:Taxonomy {name: $domain})
                        merge (r)-[:INFLUENCED_BY]->(t1)
                        merge (r)-[:INFLUENCED_BY]->(t2)
                        merge (r)-[:INFLUENCED_BY]->(t3)`, {
                                    requestObjectId: serviceDescription.objectId,
                                    measurementType: measurementType,
                                    measurementAspect: serviceDescription.monitoringAspectDetail,
                                    domain: serviceDescription.domainDetail,
                                }).then(result => {
                                console.info(`Created relation between taxonomy nodes and request ${serviceDescription.objectId}.`);
                            });
                        }
                    });
                })
            });
    }

    // Publish an DB change of the newly created grouping
    private _advertiseDatabaseChange() {
        const change: DatabaseChange = {
            name: "GROUPING_CHANGED",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: true,
            hasTaskChanged: true,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }

    private _advertiseGroupingOnRestart() {
        const change: DatabaseChange = {
            name: "GROUPING_CHANGED",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: false,
            hasTaskChanged: false,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }
}
