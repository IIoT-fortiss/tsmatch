/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * creates task controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {DbContext} from "@coaty/core/db";

import {ObjectCacheController} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {modelTypes, ServiceTaskRequest} from "../shared/models";
import {LocationRepository} from "../shared/repository/LocationRepository";

import * as matching from "./MatchingFunctions";
import _ from "underscore";
import {Events} from "./Events";


export class TaskController extends ObjectCacheController<ServiceTaskRequest> {
    private dbContext: DbContext;

    onInit() {
        super.onInit();
        this.dbContext = new DbContext(this.runtime.databaseOptions["neo4j"]);
        Events._advertiseGroupingOnRestart(this.communicationManager, this.runtime.newUuid());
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

                // group sensors by location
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
                    // merge sensors with their location info into the same object
                    let groupedSensorList = [];
                    for (let element of result) {
                        let sensorWithFeatureOfInterest = {};
                        for (let index in element._fields) {
                            sensorWithFeatureOfInterest[element.keys[index]] = element._fields[index];
                        }
                        groupedSensorList.push(sensorWithFeatureOfInterest);
                    }

                    // find the respective measurement type of a given service request
                    matching.findMeasurementType(serviceDescription, this.dbContext).then(measurementType => {
                        // match service requests with sensors based on tf-idf scores
                        let matchingResultList = matching.matchBasedOnStringSimilarity(measurementType, groupedSensorList);
                        let grouping = _.groupBy(matchingResultList, function (group) {
                            // group sensors by location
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

                        // grouping is not possible case
                        if (Object.keys(grouping).length === 0) {
                            console.warn("Grouping is not possible: ", serviceDescription.objectId);
                            // create relations to taxonomy nodes
                            this.dbContext.callExtension("runQuery",
                                `match (r:Request {objectId: $requestObjectId})
                        match (t1:Taxonomy {name: $measurementAspect})
                        match (t2:Taxonomy {name: $domain})
                        set r.isProcessed=true
                        merge (r)-[:INFLUENCED_BY]->(t1)
                        merge (r)-[:INFLUENCED_BY]->(t2)`, {
                                    requestObjectId: serviceDescription.objectId,
                                    measurementAspect: serviceDescription.monitoringAspectDetail,
                                    domain: serviceDescription.domainDetail,
                                }).then(result => {
                                console.info(`Created relation between taxonomy nodes and request ${serviceDescription.objectId}.`);
                            })
                            Events._advertiseDatabaseChange(this.communicationManager, this.runtime.newUuid());
                        } else {
                            // grouping is possible case
                            let aggregationId = 1;
                            let groupingCounter = 0;
                            for (let key in grouping) {
                                for (let sensorObject of grouping[key]) {
                                    // create relations between sensors and service request based on the grouping
                                    this.dbContext.callExtension("runQuery",
                                        `match (s:Sensor {objectId: $sensorId})
                                match (r:Request {objectId: $requestObjectId})
                                merge (s)-[rel:USED_BY {aggregationId: $aggregationId}]->(r)
                                set r.isProcessed=true
                                return s,r,rel`, {
                                            sensorId: sensorObject.sensor.properties.objectId,
                                            requestObjectId: serviceDescription.objectId,
                                            aggregationId: aggregationId
                                        }).then(result => {
                                        groupingCounter++;
                                        if (groupingCounter === Object.keys(grouping).length) {
                                            Events._advertiseDatabaseChange(this.communicationManager, this.runtime.newUuid());
                                        }
                                    }).catch(error => {
                                        console.log("Error during creation of relations between request node and sensor node: ", error);
                                    })
                                }
                                aggregationId++;
                            }

                            // create relations between service request and taxonomy nodes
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
}
