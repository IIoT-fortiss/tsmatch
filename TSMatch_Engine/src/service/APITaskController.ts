/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {AdvertiseEvent, Controller, TaskStatus} from "@coaty/core";
import {DbContext} from "@coaty/core/db";
import {
    DatabaseChange,
    modelTypes,
    ObservationResults,
    ServiceTaskRequest,
    ServieTaskRequestPriority
} from "../shared/models";
import {RequestRepository} from "../shared/repository/RequestRepository";
import {GroupingRepository} from "../shared/repository/GroupingRepository";
import {LocationRepository} from "../shared/repository/LocationRepository";


/**
 * Generate a service request based on user input then advertize it as object request
 */
export class APITaskController extends Controller {
    serviceRequest;
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeMatchingResults();
        this.communicationManager
            .observeRaw(process.env.TOPIC_REQUEST)
            .subscribe(topicWithPayload => this._generateRequests(topicWithPayload));
        this.communicationManager
            .observeRaw(process.env.TOPIC_DELETE_REQUEST)
            .subscribe(topicWithPayload => this._deleteRequest(topicWithPayload));
    }

    /**
     * Observe grouping events and return response to the users
     * @private
     */
    private _observeMatchingResults() {
        this.communicationManager
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                if (event.data.object.name !== "GROUPING_CHANGED") {
                    return;
                }

                // send successful grouping results
                GroupingRepository.getNotSentSuccessfulGroupings(this._dbCtx).then(result => {
                    let groupingList = {};
                    let requestIdList = [];
                    let matchedLocations = {};
                    result.forEach(grouping => {
                        // create a response object for each of the grouping
                        const requestId = grouping._fields[0].properties.objectId;
                        const sensorId = grouping._fields[1].properties.objectId;
                        const aggregationId = grouping._fields[2].properties.aggregationId;
                        if (!groupingList[requestId]) {
                            groupingList[requestId] = {};
                            groupingList[requestId][aggregationId] = [];
                            groupingList[requestId][aggregationId].push(sensorId);
                            matchedLocations[requestId] = [];
                        } else {
                            if (!groupingList[requestId][aggregationId]) {
                                groupingList[requestId][aggregationId] = [];
                            }
                            if (!groupingList[requestId][aggregationId].includes(sensorId)) {
                                groupingList[requestId][aggregationId].push(sensorId);
                            }
                        }

                        let location = {
                            building: {
                                name: grouping._fields[5].properties.name,
                                address: grouping._fields[5].properties.address
                            },
                            floor: grouping._fields[4].properties.name,
                            room: grouping._fields[3].properties.name
                        }

                        // find the registered locations with a related sensor for the given service request
                        let exists = false;
                        matchedLocations[requestId].forEach(locationElement => {
                            if (JSON.stringify(locationElement) === JSON.stringify(location)) {
                                exists = true;
                            }
                        })
                        if (!exists) {
                            matchedLocations[requestId].push(location);
                        }

                        requestIdList.push(requestId);
                        GroupingRepository.markGroupingAsResponseSent(this._dbCtx, requestId).then();
                    });

                    // find the locations that has no sensor related with the given service request
                    this._findNonMatchedLocations(matchedLocations).then(nonMatchedLocationList => {
                        this.communicationManager
                            .publishRaw(process.env.TOPIC_RESPONSE, JSON.stringify({
                                grouping: groupingList,
                                nonMatchedLocations: nonMatchedLocationList
                            }));
                    });

                    // get unsuccessful groupings that are not yet sent as response (requests)
                    GroupingRepository.getNotSentUnsuccessfulGroupings(this._dbCtx).then(result => {
                        result.forEach(grouping => {
                            let response = {};
                            const requestId = grouping._fields[0].properties.objectId;
                            if (!requestIdList.includes(requestId)) {
                                response["name"] = "groupingNotPossible";
                                response["requestId"] = requestId;

                                GroupingRepository.markGroupingAsResponseSent(this._dbCtx, requestId);
                                this.communicationManager
                                    .publishRaw(process.env.TOPIC_RESPONSE, JSON.stringify(response));
                            }
                        });
                    })
                });
            });

        this.communicationManager
            // Observe advertised event of type Database Change sent when a change in the DB collection grouping occurs
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
            .subscribe(event => {
                const j = event.data.object as ObservationResults;
                let sensorIdList = [];
                j.grouping.forEach(group => {
                    sensorIdList.push(group.sensorId);
                })
                const obs = {
                    name: j.name,
                    objectId: j.objectId,
                    objectType: j.objectType,
                    responseId: j.grouping[0].requestObjectId,
                    results: j.results,
                    timestamp: j.timestamp,
                    sensorIds: sensorIdList,
                    location: j.grouping[0].location
                };
                this.communicationManager
                    .publishRaw(process.env.TOPIC_OBSERVATION, JSON.stringify(obs));
            });
    }

    /**
     * find nonMatched location for each of the service request given in the "matchedLocations" parameter
     * matched location refers to a location node in the db with a sensor that matches the requirements
     * of that request and therefore provide data
     * @param matchedLocations
     * @private
     */
    private async _findNonMatchedLocations(matchedLocations) {
        let nonMatchedLocations = {};

        await LocationRepository.getAllLocationNodes(this._dbCtx).then(locationList => {
            locationList.forEach(locationNode => {
                // get each of the location nodes in the db
                let locationObject = {
                    building: {
                        name: locationNode._fields[2].properties.name,
                        address: locationNode._fields[2].properties.address
                    },
                    floor: locationNode._fields[1].properties.name,
                    room: locationNode._fields[0].properties.name,
                }

                // for each of the service request in matchedLocations, find the non-matched locations
                for (let requestId in matchedLocations) {
                    let exists = false;
                    if (!nonMatchedLocations[requestId]) {
                        nonMatchedLocations[requestId] = [];
                    }
                    matchedLocations[requestId].forEach(matchedLocation => {
                        if (JSON.stringify(matchedLocation) === JSON.stringify(locationObject)) {
                            exists = true;
                        }
                    });

                    if (!exists) {
                        nonMatchedLocations[requestId].push(locationObject);
                    }
                }

            });
        });

        return nonMatchedLocations;
    }

    /**
     * Generate a service request and advertise it over coaty
     * @param message
     * @private
     */
    private _generateRequests(message) {
        let payload = message[1];
        message = JSON.parse(payload.toString());
        if (message.hasOwnProperty("featureOfInterest") && message.hasOwnProperty("unitOfMeasurement") && message.hasOwnProperty("creatorId") && message.hasOwnProperty("threshold") && message.hasOwnProperty("location") && message.hasOwnProperty("uuid") && message.uuid !== undefined && message.location !== undefined && message.threshold !== undefined && message.creatorId !== undefined && message.unitOfMeasurement !== undefined && message.featureOfInterest !== undefined) {
            // tslint:disable-next-line: max-line-length
            let serviceRequest = this._createRequest(message);
            RequestRepository.insertRequest(this._dbCtx, serviceRequest).then(result => {
                this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(serviceRequest));
            });
            console.log("|-------------------------------------------------------------------------------------|");
            console.log("|-----> Your service request has been advertised: ------------------------------------|");
            console.log(serviceRequest);
        } else {
            console.log("service request is not valid");
        }
    }

    /**
     * Creates a new service request
     */
    private _createRequest(rawRequest): ServiceTaskRequest {
        return {
            objectId: rawRequest.uuid,
            objectType: modelTypes.OBJECT_TYPE_SERVICE_DESCRIPTION,
            coreType: "Task",
            name: `Service Request`,
            creatorId: rawRequest.creatorId,
            creationTimestamp: Date.now(),
            status: TaskStatus.Request,
            FeatureOfInterest: rawRequest.featureOfInterest,
            unitOfMeasurement: rawRequest.unitOfMeasurement,
            threshold: rawRequest.threshold,
            Location: rawRequest.location,
            MQTTtopic: "updates",
            urgency: ServieTaskRequestPriority.Critical,
            domain: rawRequest.domain,
            domainDetail: rawRequest.domainDetail,
            monitoringAspect: rawRequest.monitoringAspect,
            monitoringAspectDetail: rawRequest.monitoringAspectDetail
        };
    }

    /**
     * Delete a given service request and advertise the deletion
     * @param message
     * @private
     */
    private _deleteRequest(message) {
        message = JSON.parse(message[1]);
        console.log("Delete request: ", message);
        if (message.hasOwnProperty("requestId") && message.requestId !== undefined) {
            RequestRepository.deleteRequest(this._dbCtx, message.requestId).then(result => {
                console.log("Request deleted!");
                this._advertiseDatabaseChange();
            }).catch(error => {
                console.log("Error while deleting a request: ", message.requestId, " - ", error);
            });
        } else {
            console.log("paylaod of DELETE_REQUEST is not valid");
        }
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
}
