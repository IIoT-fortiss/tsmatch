/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { AdvertiseEvent, Controller, TaskStatus } from "@coaty/core";
import { DbContext } from "@coaty/core/db";
// import * as colors from "colors";
import { Subject } from "rxjs";
// import { Observable } from "rxjs";
import { Db } from "../shared/db";
import { modelTypes , ObservationResults, ServiceTaskRequest, ServieTaskRequestPriority} from "../shared/models";


// Generate a service request based on user input then advertize it as object request
export class TaskController extends Controller {
    serviceRequest;
    private _dbCtx: DbContext;
    private _response = new Subject();
    private _results = new Subject();

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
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
        .subscribe(event => {
            this._dbCtx.findObjects("grouping")
                .then(iterator => iterator.forBatch(grouping => {
                    groupings = grouping;
                 }))
                 .then(() => {
                    const j = groupings.length;
                    console.log("response is: ", j);
                    this._response.next(groupings[(j - 1)]);
                });
        });
        this.communicationManager
         //  Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
        .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
        .subscribe(event  => {
            const j = event.data.object as ObservationResults;
            const obs = {
                name: j.name,
                objectId: j.objectId,
                objectType: j.objectType,
                responseId: j.parentObjectId,
                results: j.results,
                timestamp : j.timestamp,
                sensorIds : j.grouping.sensorObjectId,
                location : {
                    room: j.grouping.roomName,
                    floor: j.grouping.floorName,
                    building: j.grouping.buildingName,
                },
            };
            this._results.next(obs);
        });
    }

    // private _observeAdvertiseLog() {
    //     console.log("|-----> Your request is being processed------------------------------------------------|");
    //     console.log("|--------------------------------------------------------------------------------------|");
    //     let groupings = [];
    //     let features = [];
    //     let sen;
    //     let serReq;
    //     this.communicationManager
    //     // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
    //         .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
    //           .subscribe(event => {
    //                  this._dbCtx.findObjects("feature")
    //                     .then(iterator => iterator.forBatch(feature => {
    //                         features = feature;
    //                         // console.log(features);
    //                     }));
    //                  this._dbCtx.findObjects("grouping")
    //                         .then(iterator => iterator.forBatch(grouping => {
    //                             groupings = grouping;
    //                             // tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                             // this.communicationManager.publishRaw("INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(groupings));
    //                         }))
    //                         .then(() => {
    //                             console.log("response is: ", groupings);
    //                             this._response.next(groupings);
    //                             groupings.forEach((group, index) => {
    //                                 if (group.name === "groupingNotPossible") {
    //                                 //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                     console.log(colors.red("Mapping for <" + group.featureOfInterest + "> is not possible because there is no sensor mathcing the selected feature"));
    //                                 } else {
    //     // tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                 console.log("|---------------------------------------------------------------------------------------|");
    //     // tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                 console.log("|-----> The response of your service request is:                  ----------------------|");
    //                                 for (const grouping of group.grouping) {
    //     // tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                     // console.log("|-----> The grouping:     ", grouping, "                      ----------------------|");
    //                                     for (const sensorObjectId of grouping.sensorObjectId) {
    //                                         this._dbCtx.findObjectById("sensor", sensorObjectId)
    //                                             .then(sensor => {
    //                                                 sen = sensor;
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                                 console.log("|********  Selected Sensor :                                ----------------------------|");
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                                 console.log("|           +     Sensor name: ", colors.italic(sen.name), "--------------------------------------------|");
    //                                                 for (const feature of features) {
    //                                                     //  console.log("Available features' parentObjectId: ", feature.parentObjectId);
    //                                                     if (feature.parentObjectId === sen.thing.objectId) {
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                                         console.log("|           +     Sensor location: ", colors.italic(feature.metadata.room),
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                                         colors.italic(feature.metadata.floor), colors.italic(feature.metadata.building),  "---------------------------|");
    //                                                     }
    //                                                 }
    //                                             });
    //                                     }
    // tslint:disable-next-line: max-line-length
    //                                     console.log("|---------------------------------------------------------------------------------------|");
    //                                 }
    //                                 this.communicationManager
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                     //  Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
    //                                     .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS)
    //                                     //  tslint:disable-next-line: no-shadowed-variable
    //                                     .subscribe(event  => {
    //                                         //  tslint:disable-next-line: max-line-length
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                         console.log("|---------------------------------------------------------------------------------------|");
    //                                         const j = event.data.object as ObservationResults;
    //                                         // console.log("ObservationResults", j);
    //                                         // tslint:disable-next-line: variable-name
    //                                         const Obs = {
    //                                             name: j.name,
    //                                             objectId: j.objectId,
    //                                             objectType: j.objectType,
    //                                             responseId: j.parentObjectId,
    //                                             results: j.results,
    //                                             timestamp : Date.now(),
    //                                             sensorIds : j.grouping.sensorObjectId,
    //                                             location : {
    //                                                 room: j.grouping.roomName,
    //                                                 floor: j.grouping.floorName,
    //                                                 building: j.grouping.buildingName,
    //                                             },
    //                                         };
    //                                         this._results.next(Obs);
    //                                         // tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                         // this.communicationManager.publishRaw("INNOVINT/OBSERVATION/NDATA/TSMATCH_INNOVINT_1", JSON.stringify(Obs));
    //                                         this._dbCtx.findObjectById("request", j.parentObjectId)
    //                                         .then(serRequ => {
    //                                             serReq = serRequ;
    //                                             //  console.log("DB value", serReq);
    //                                             //  tslint:disable-next-line: max-line-length
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                             console.log ("|--------> Average value: ", colors.yellow(j.results.toFixed(2)), colors.white(serReq.unitOfMeasurement), "         -----------------------|");
    //                                             //  tslint:disable-next-line: max-line-length
    //         //  tslint:disable-next-line: max-line-length
    // tslint:disable-next-line: max-line-length
    //                                             console.log ("|--------> Location :", j.grouping.buildingName, j.grouping.floorName , j.grouping.roomName, "          ------------------------------|");
    //                                             if (j.results >=  serReq.threshold) {
    // tslint:disable-next-line: max-line-length
    //                                                 console.log("|+++++++++++++++", colors.red( "!!!Notification!!!  the treshold value ("),
    // tslint:disable-next-line: max-line-length
    //                                                 colors.yellow(serReq.threshold.toString()), colors.red(") has been reached"), " -------|");
    //                                             }
    //                                         });
    //                                     });
    //                                 }
    //                            });
    //                         });
    //                 });
    // }
    // Generate the service request based on user inputs
    private _generateRequests(message) {
            message = JSON.parse(message);
            if (message.hasOwnProperty("featureOfInterest") && message.hasOwnProperty("unitOfMeasurement") && message.hasOwnProperty("creatorId") && message.hasOwnProperty("threshold") && message.hasOwnProperty("location") && message.hasOwnProperty("uuid") && message.uuid !== undefined && message.location !== undefined  && message.threshold !== undefined && message.creatorId !== undefined && message.unitOfMeasurement !== undefined && message.featureOfInterest !== undefined) {
                // tslint:disable-next-line: max-line-length
                this.serviceRequest = this._createRequest(message.featureOfInterest, message.unitOfMeasurement, message.creatorId, message.threshold, message.location, message.uuid);
                this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(this.serviceRequest));
                console.log(this.serviceRequest);
                this._dbCtx.insertObjects(Db.COLLECTION_REQUEST, this.serviceRequest, true);
                console.log("|-------------------------------------------------------------------------------------|");
                console.log("|-----> Your service request has been advertized: ------------------------------------|");
                console.log(this.serviceRequest);
            } else { console.log ("service request is not valid"); }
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
            unitOfMeasurement: unitOfMeasurement ,
            threshold: threshold,
            Location: location,
            MQTTtopic: "updates",
            urgency: ServieTaskRequestPriority.Critical,
        };
    }
    private _deleteRequest(message) {
        let  groupingToBeDeleted ;
        message = JSON.parse(message);
        if (message.hasOwnProperty("requestId") && message.requestId !== undefined) {
            console.log("deleteRequest", message);
            this._dbCtx.deleteObjectsById("request", message.requestId);
            this._dbCtx.deleteObjectsById("service", message.requestId);
            this._dbCtx.findObjects("grouping")
                .then(iterator => iterator.forBatch(grouping => {
                    groupingToBeDeleted = grouping;
                }))
                .then(() => {
                    groupingToBeDeleted.forEach((group, index) => {
                        console.log(group.parentObject);
                        if (group.parentObject === message.requestId) {
                            console.log("delete grouping");
                            this._dbCtx.deleteObjectsById("grouping", group.objectId);
                            // this._dbCtx.updateObjectProperty("grouping", group.objectId, "name", "deleted");
                        }
                    });
                });
        } else {console.log("paylaod of DELETE_REQUEST is not valid"); }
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
