/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * creates feature of Interest controller for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { CoatyObject, DiscoverEvent, ObjectCacheController, Uuid } from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import { FeatureOfInterest, SensorThingsTypes } from "@coaty/core/sensor-things";
import { Observable } from "rxjs";
import { timeout } from "rxjs/operators";
import { Db } from "../shared/db";



/**
 * Discovers sensor thing objects by given object Ids and maintains a local cache of
 * resolved objects.
 */
export class FeatureOfInterestController extends ObjectCacheController<CoatyObject> {
    private _dbCtx: DbContext;
    // private _featureOfInterests = new Map<Uuid, FeatureOfInterest>();
    onInit() {
        super.onInit();
        // tslint:disable-next-line: no-string-literal
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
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
        this._discoverFeatureofInterest();
    }

    private _observeAdvertiseSensor() {
        return this.communicationManager
            .observeAdvertiseWithObjectType(SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST)
            .subscribe(event => {
                const featureOfInterest = event.data.object;
                this._dbCtx.insertObjects(Db.COLLECTION_FEATURE, featureOfInterest , true);
                // console.log("Feature of Interest event observed", event.data.object as FeatureOfInterest);
            });
    }
    private _discoverFeatureofInterest() {
        return this.communicationManager.publishDiscover(DiscoverEvent
            .withObjectTypes([SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST]))
            .subscribe(event => {
                // console.log(event);
                const featureOfInterest = event.data.object;
                this._dbCtx.insertObjects(Db.COLLECTION_FEATURE, featureOfInterest , true);
                // console.log("Feature of Interest event observed", featureOfInterest as FeatureOfInterest);
            });
    }

}
