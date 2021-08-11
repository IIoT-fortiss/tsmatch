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
import {modelTypes, ObservationResults, ServiceTaskRequest, ServieTaskRequestPriority} from "../shared/models";
import {RequestRepository} from "../shared/repository/RequestRepository";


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
        // this._observeAdvertiseLog();
        this._observeMatchingResults();
    }

    registerRaw(rawObs) {
        rawObs.subscribe(([topic, payload]) => {
            this._generateRequests(payload.toString());
        });
    }

    usubscribeRequestRaw(rawUnsubscribeRaw) {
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
        let groupings;
        this.communicationManager
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                    }))
                    .then(() => {
                        for (let grouping of groupings) {
                            this._response.next(grouping);
                        }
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
                    responseId: j.parentObjectId,
                    results: j.results,
                    timestamp: j.timestamp,
                    sensorIds: j.grouping.sensorObjectId,
                    location: {
                        room: j.grouping.roomName,
                        floor: j.grouping.floorName,
                        building: j.grouping.buildingName,
                    },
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
        let groupingToBeDeleted;
        message = JSON.parse(message);
        if (message.hasOwnProperty("requestId") && message.requestId !== undefined) {
            console.log("deleteRequest", message);
            this._dbCtx.deleteObjectsById("request", message.requestId);
            this._dbCtx.deleteObjectsById("service", message.requestId);
            this._dbCtx.findObjects("grouping")
                .then(iterator => iterator.forBatch(grouping => {
                    groupingToBeDeleted = grouping;
                }))
                .then(() => {
                    groupingToBeDeleted.forEach((group, index) => {
                        console.log(group.parentObject);
                        if (group.parentObject === message.requestId) {
                            console.log("delete grouping");
                            this._dbCtx.deleteObjectsById("grouping", group.objectId);
                            // this._dbCtx.updateObjectProperty("grouping", group.objectId, "name", "deleted");
                        }
                    });
                });
        } else {
            console.log("paylaod of DELETE_REQUEST is not valid");
        }
        // .then(() => {
        //     const change: DatabaseChange = {
        //         name: "Db collectiongrouping change",
        //         objectId: this.runtime.newUuid(),
        //         objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
        //         coreType: "CoatyObject",
        //         hasLogChanged: false,
        //         hasTaskChanged: true,
        //     };
        //     this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
        // });
    }
}
