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

                GroupingRepository.getNotSentSuccessfulGroupings(this._dbCtx).then(result => {
                    let groupingList = {};
                    let requestIdList = [];
                    result.forEach(grouping => {
                        const requestId = grouping._fields[0].properties.objectId;
                        const sensorId = grouping._fields[1].properties.objectId;
                        const aggregationId = grouping._fields[2].properties.aggregationId;
                        if (!groupingList[requestId]) {
                            groupingList[requestId] = {};
                            groupingList[requestId][aggregationId] = [];
                            groupingList[requestId][aggregationId].push(sensorId)
                        } else {
                            if (!groupingList[requestId][aggregationId]) {
                                groupingList[requestId][aggregationId] = [];
                            }
                            if (!groupingList[requestId][aggregationId].includes(sensorId)) {
                                groupingList[requestId][aggregationId].push(sensorId);
                            }
                        }

                        requestIdList.push(requestId);
                        GroupingRepository.markGroupingAsResponseSent(this._dbCtx, requestId);
                    });

                    console.log("Groupings: ", result, "\n", groupingList);
                    this._response.next(groupingList);

                    // get unsuccessful groupings that are not yet sent as response (requests)
                    RequestRepository.getAllRequests(this._dbCtx).then(requestList => {
                        console.log("Requests: ", JSON.stringify(requestList));
                        GroupingRepository.getNotSentUnsuccessfulGroupings(this._dbCtx).then(result => {
                            console.log("Results: ", result);
                            if (result.length === 0) {
                            }
                            result.forEach(grouping => {
                                let response = {};
                                const requestId = grouping._fields[0].properties.objectId;
                                if (!requestIdList.includes(requestId)) {
                                    response["name"] = "groupingNotPossible";
                                    response["requestId"] = requestId;

                                    GroupingRepository.markGroupingAsResponseSent(this._dbCtx, requestId);
                                    console.log("Sending response: ", response);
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

    private _generateRequests(message) {
        message = JSON.parse(message);
        if (message.hasOwnProperty("featureOfInterest") && message.hasOwnProperty("unitOfMeasurement") && message.hasOwnProperty("creatorId") && message.hasOwnProperty("threshold") && message.hasOwnProperty("location") && message.hasOwnProperty("uuid") && message.uuid !== undefined && message.location !== undefined && message.threshold !== undefined && message.creatorId !== undefined && message.unitOfMeasurement !== undefined && message.featureOfInterest !== undefined) {
            // tslint:disable-next-line: max-line-length
            this.serviceRequest = this._createRequest(message.featureOfInterest, message.unitOfMeasurement, message.creatorId, message.threshold, message.location, message.uuid);
            this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this.serviceRequest));
            RequestRepository.insertRequest(this._dbCtx, this.serviceRequest).then(result => {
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
    private _createRequest(
        // tslint:disable-next-line: max-line-length
        featureOfInterest: string, unitOfMeasurement: string, creatorId: string, threshold: number, location: string, uuid): ServiceTaskRequest {
        return {
            objectId: uuid,
            objectType: modelTypes.OBJECT_TYPE_SERVICE_DESCRIPTION,
            coreType: "Task",
            name: `Service Description`,
            creatorId: creatorId,
            creationTimestamp: Date.now(),
            status: TaskStatus.Request,
            FeatureOfInterest: featureOfInterest,
            unitOfMeasurement: unitOfMeasurement,
            threshold: threshold,
            Location: location,
            MQTTtopic: "updates",
            urgency: ServieTaskRequestPriority.Critical,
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
