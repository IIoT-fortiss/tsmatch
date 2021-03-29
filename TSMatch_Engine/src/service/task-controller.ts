/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates task controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {DbContext} from "@coaty/core/db";
import {Db} from "../shared/db";
import * as matching from "./matchingFunctions";

import {AdvertiseEvent, ObjectCacheController} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {DatabaseChange, modelTypes, ServiceTaskRequest} from "../shared/models";


export class TaskController extends ObjectCacheController<ServiceTaskRequest> {
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
        this._advertiseGroupingOnRestart();
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeAdvertiseServiceDesription();
    }

    // observe service request and creating grouping based on the service requirements
    private _observeAdvertiseServiceDesription() {
        this.communicationManager
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_SERVICE_DESCRIPTION)
            .subscribe(event => {
                // tslint:disable-next-line: prefer-const
                let grouping;
                let retrivedSensors = [];
                let selectedSensors = [];
                let features = [];
                const serviceDescription = event.data.object as ServiceTaskRequest;
                this._dbCtx.insertObjects(Db.COLLECTION_SERIVICE, serviceDescription, true);
                NodeUtils.logInfo("service event observed");
                this._dbCtx.findObjects("sensor")
                    .then(iterator => iterator.forBatch(sensor => {
                        retrivedSensors = sensor;
                    }))
                    // .then(() => selectedSensors = matching.matchBasedOnStringSimilarity(serviceDescription, retrivedSensors))
                    .then(() => selectedSensors = matching.matchBasedOnTFidF(serviceDescription, retrivedSensors))
                    .then(() => {
                        if (selectedSensors.length !== 0) {
                            // console.log("selected sensors are :", selectedSensors);
                            this._dbCtx.findObjects("feature")
                                .then(iterator => iterator.forBatch(feature => {
                                    features = feature;
                                }))
                                .then(() => {
                                    if (serviceDescription.Location === "Per-device") {
                                        // tslint:disable-next-line: max-line-length
                                        grouping = matching.groupingPerDevice(serviceDescription.objectId, serviceDescription.FeatureOfInterest, selectedSensors);
                                    } else if (serviceDescription.Location === "Per-building") {
                                        // tslint:disable-next-line: max-line-length
                                        grouping = matching.groupPerBuilding(serviceDescription.objectId, serviceDescription.FeatureOfInterest, selectedSensors, features);
                                    } else if (serviceDescription.Location === "Per-floor") {
                                        // console.log(features, selectedSensors);
                                        // tslint:disable-next-line: max-line-length
                                        grouping = matching.groupPerFloor(serviceDescription.objectId, serviceDescription.FeatureOfInterest, selectedSensors, features);
                                    } else {
                                        // tslint:disable-next-line: max-line-length
                                        grouping = matching.groupPerRoom(serviceDescription.objectId, serviceDescription.FeatureOfInterest, selectedSensors, features);
                                    }

                                    grouping.timestamp = Date.now();
                                })
                                .then(() => this._dbCtx.insertObjects(Db.COLLECTION_GROUPING, grouping, true))
                                .then(() => this._advertiseDatabaseChange())
                                .catch(error => {
                                    // Handle any errors
                                    NodeUtils.logError(error);
                                });
                        } else {
                            grouping = matching.groupingNotPossible(serviceDescription, serviceDescription.FeatureOfInterest);
                            grouping.timestamp = Date.now();
                            this._dbCtx.insertObjects(Db.COLLECTION_GROUPING, grouping, true)
                                .then(() => this._advertiseDatabaseChange())
                                .catch(error => {
                                    // Handle any errors
                                    NodeUtils.logError(error);
                                });
                        }
                    });

            });
    }

    // Publish an DB change of the newly created grouping
    private _advertiseDatabaseChange() {
        const change: DatabaseChange = {
            name: "Db collectiongrouping change",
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
            name: "Db collectiongrouping change",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: false,
            hasTaskChanged: false,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }
}
