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


export class TaskController extends ObjectCacheController<ServiceTaskRequest> {
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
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
                // tslint:disable-next-line: prefer-const
                const serviceDescription = event.data.object as ServiceTaskRequest;
                NodeUtils.logInfo("service event observed");

                let sensorGroupingPromise;
                console.log(serviceDescription.Location);
                switch (serviceDescription.Location) {
                    case "Per-building":
                        sensorGroupingPromise = LocationRepository.getSensorsByBuilding(this._dbCtx);
                        break;
                    case "Per-floor":
                        sensorGroupingPromise = LocationRepository.getSensorsByFloor(this._dbCtx);
                        break;
                    case "Per-room":
                        sensorGroupingPromise = LocationRepository.getSensorsByRoom(this._dbCtx);
                        break
                    default:
                        sensorGroupingPromise = LocationRepository.getSensorsByDevice(this._dbCtx);
                }

                sensorGroupingPromise.then(result => {
                    let rawSensorList = [];
                    for (let element of result) {
                        rawSensorList.push(JSON.parse(JSON.stringify(element._fields[element._fields.length - 1])).properties);
                    }
                    let matchingResult = matching.matchBasedOnTFidF(serviceDescription, rawSensorList);
                    console.log(matchingResult);
                });
            });
    }

    // Publish an DB change of the newly created grouping
    /*private _advertiseDatabaseChange() {
        const change: DatabaseChange = {
            name: "Db collectiongrouping change",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: true,
            hasTaskChanged: true,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }*/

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
