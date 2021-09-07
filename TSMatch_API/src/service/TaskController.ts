/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {AdvertiseEvent, Controller, TaskStatus} from "@coaty/core";
import {DbContext} from "@coaty/core/db";
import {Subject} from "rxjs";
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


// Generate a service request based on user input then advertize it as object request
export class TaskController extends Controller {
    serviceRequest;
    private _dbCtx: DbContext;
    private _response = new Subject();
    private _results = new Subject();

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeMatchingResults();
    }

    registerRaw(rawObs) {
        rawObs.subscribe(([topic, payload]) => {
            this._generateRequests(payload.toString());
        });
    }

    unsubscribeRequestRaw(rawUnsubscribeRaw) {
        rawUnsubscribeRaw.subscribe(([topic, payload]) => {
            this._deleteRequest(payload.toString());
        });
    }

    get responseObservable() {
        return this._response.asObservable();
    }

    get resultsObservable() {
        return this._results.asObservable();
    }

    // Observe grouping events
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

                    console.log("Matched locations: ", matchedLocations);
                    this._findNonMatchedLocations(matchedLocations).then(nonMatchedLocationList => {
                        console.log("groupingList: ", JSON.stringify({
                            grouping: groupingList,
                            nonMatchedLocationList: nonMatchedLocationList
                        }));
                        this._response.next({
                            grouping: groupingList,
                            nonMatchedLocations: nonMatchedLocationList
                        });
                    });

                    // get unsuccessful groupings that are not yet sent as response (requests)
                    RequestRepository.getAllRequests(this._dbCtx).then(requestList => {
                        GroupingRepository.getNotSentUnsuccessfulGroupings(this._dbCtx).then(result => {
                            if (result.length === 0) {
                            }
                            result.forEach(grouping => {
                                let response = {};
                                const requestId = grouping._fields[0].properties.objectId;
                                if (!requestIdList.includes(requestId)) {
                                    response["name"] = "groupingNotPossible";
                                    response["requestId"] = requestId;

                                    GroupingRepository.markGroupingAsResponseSent(this._dbCtx, requestId);
                                    this._response.next(response);
                                }
                            });
                        })
                    });
                });
            });
        this.communicationManager
            //  Observe advertised event of type Database Change sent when a change in the DB collection grouping occurs
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
            .subscribe(event => {
                const j = event.data.object as ObservationResults;
                const obs = {
                    name: j.name,
                    objectId: j.objectId,
                    objectType: j.objectType,
                    responseId: j.grouping.requestObjectId,
                    results: j.results,
                    timestamp: j.timestamp,
                    sensorIds: j.grouping.sensorId,
                    location: j.grouping.location
                };
                this._results.next(obs);
            });
    }

    private async _findNonMatchedLocations(matchedLocations) {
        let nonMatchedLocations = {};

        await LocationRepository.getAllLocationNodes(this._dbCtx).then(locationList => {
            locationList.forEach(locationNode => {
                let locationObject = {
                    building: {
                        name: locationNode._fields[2].properties.name,
                        address: locationNode._fields[2].properties.address
                    },
                    floor: locationNode._fields[1].properties.name,
                    room: locationNode._fields[0].properties.name,
                }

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

    private _generateRequests(message) {
        message = JSON.parse(message);
        if (message.hasOwnProperty("featureOfInterest") && message.hasOwnProperty("unitOfMeasurement") && message.hasOwnProperty("creatorId") && message.hasOwnProperty("threshold") && message.hasOwnProperty("location") && message.hasOwnProperty("uuid") && message.uuid !== undefined && message.location !== undefined && message.threshold !== undefined && message.creatorId !== undefined && message.unitOfMeasurement !== undefined && message.featureOfInterest !== undefined) {
            // tslint:disable-next-line: max-line-length
            this.serviceRequest = this._createRequest(message);
            RequestRepository.insertRequest(this._dbCtx, this.serviceRequest).then(result => {
                this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this.serviceRequest));
            });
            console.log("|-------------------------------------------------------------------------------------|");
            console.log("|-----> Your service request has been advertised: ------------------------------------|");
            console.log(this.serviceRequest);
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
            name: `Service Description`,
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

    private _deleteRequest(message) {
        message = JSON.parse(message);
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
