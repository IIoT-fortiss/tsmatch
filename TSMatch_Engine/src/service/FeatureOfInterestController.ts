/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates feature of Interest controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {CoatyObject, DiscoverEvent, ObjectCacheController, Uuid} from "@coaty/core";
import {DbContext} from "@coaty/core/db";
import {FeatureOfInterest, SensorThingsTypes} from "@coaty/core/sensor-things";
import {Observable} from "rxjs";
import {timeout} from "rxjs/operators";
import {FeatureOfInterestEventHandler} from "../shared/eventhandler/FeatureOfInterestEventHandler";

/**
 * Discover feature of interest objects related to a specific sensor thing
 */
export class FeatureOfInterestController extends ObjectCacheController<CoatyObject> {
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["neo4j"]);
    }

    /**
     * Resolves the sensor thing object for the given object ID. Resolution
     * times out after 5 seconds.
     *
     * @param objectId the object id of the object to resolve
     */
    resolveSensorThingsObject(objectId: Uuid) {
        return this.resolveObject(objectId)
            .pipe(timeout(5000)) as Observable<FeatureOfInterest>;
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeAdvertiseSensor();
        this._discoverFeatureOfInterest();
    }

    private _observeAdvertiseSensor() {
        return this.communicationManager
            .observeAdvertiseWithObjectType(SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST)
            .subscribe(event => {
                const featureOfInterest = event.data.object;
                FeatureOfInterestEventHandler.featureOfInterestAddedHandler(this._dbCtx, featureOfInterest);
            });
    }

    private _discoverFeatureOfInterest() {
        return this.communicationManager.publishDiscover(DiscoverEvent
            .withObjectTypes([SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST]))
            .subscribe(event => {
                const featureOfInterest = event.data.object;
                FeatureOfInterestEventHandler.featureOfInterestAddedHandler(this._dbCtx, featureOfInterest);
            });
    }
}
