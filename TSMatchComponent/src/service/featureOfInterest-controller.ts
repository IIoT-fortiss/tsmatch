/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import { DbContext } from "@coaty/core/db";
import { Observable } from "rxjs";
import { timeout } from "rxjs/operators";
import { Db } from "../shared/db";

import { CoatyObject, ObjectCacheController, Uuid } from "@coaty/core";
// import { NodeUtils } from "@coaty/core/runtime-node";
import { FeatureOfInterest, SensorThingsTypes } from "@coaty/core/sensor-things";
/**
 * Discovers sensor thing objects by given object Ids and maintains a local cache of
 * resolved objects.
 */
export class FeatureOfInterestController extends ObjectCacheController<CoatyObject> {
    private _dbCtx: DbContext;
    onInit() {
        super.onInit();

        // this.objectFilter = (obj: CoatyObject) => {
        //     return obj.objectType === SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST;
        // }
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
    }

    private _observeAdvertiseSensor() {
        return this.communicationManager
            .observeAdvertiseWithObjectType(SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST)
            .subscribe(event => {
                const featureOfInterest = event.data.object;
                // as FeatureOfInterest;
                this._dbCtx.insertObjects(Db.COLLECTION_FEATURE, featureOfInterest , true);
                // console.log("Feature of Interest event observed", event.data.object as FeatureOfInterest);
            });
    }

}
