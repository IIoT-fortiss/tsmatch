
import { DbContext} from "@coaty/core/db";
import { Db } from "../shared/db";
import * as matching from "./matchingFunctions";




import { AdvertiseEvent, ObjectCacheController} from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";
import { DatabaseChange, modelTypes, ServiceTaskRequest} from "../shared/models";


/**
 * Discovers sensor thing objects by given object Ids and maintains a local cache of
 * resolved objects.
 */
export class TaskController extends ObjectCacheController<ServiceTaskRequest> {
    private _dbCtx: DbContext;
    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }
    /**
     * Resolves the sensor thing object for the given object ID. Resolution
     * times out after 5 seconds.
     *
     * @param objectId the object id of the object to resolve
     */

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();
        this._observeAdvertiseServiceDesription();
        // Observe sensors
    }

    onCommunicationManagerStopping() {
        super.onCommunicationManagerStopping();
        // this._observeAdvertiseServiceDesription?.unsubscribe();
    }

    private _observeAdvertiseServiceDesription() {
        this.communicationManager
        .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_HELLO_WORLD_SERVICE_DESCRIPTION)
            .subscribe(event => {
                // tslint:disable-next-line: prefer-const
                let grouping;
                let retriedSensors = [];
                let selectedSensors = [];
                let features = [];
                const serviceDescription = event.data.object as ServiceTaskRequest;
                this._dbCtx.insertObjects(Db.COLLECTION_SERIVICE, serviceDescription, true);
                NodeUtils.logInfo("service event observed");
                // console.log("Service feature requested is: ", serviceDescription.FeatureOfInterest[0] as ServiceTaskRequest);
                this._dbCtx.findObjects("sensor")
                    .then(iterator => iterator.forBatch(sensor => {
                        retriedSensors = sensor;
                    }))
                    // .then(() => console.log ("retrieved sensors are: ", retriedSensors))
                    .then(() => selectedSensors = matching.matchBasedOnStringSimilarity(serviceDescription, retriedSensors))
                    // .then(() => console.log("selected sensor ", selectedSensors))
                    .then(() => {if (selectedSensors.length !== 0) {
                        this._dbCtx.findObjects("feature")
                        .then(iterator => iterator.forBatch(feature => { features = feature; }))
                        .then(() => {
                            if (serviceDescription.Location[0] === "Per-device") {
                                grouping = matching.groupingPerDevice(serviceDescription.objectId, selectedSensors);
                            } else if (serviceDescription.Location[0] === "Per-building") {
                                grouping = matching.groupPerBuilding(serviceDescription.objectId, selectedSensors, features);
                            } else {
                                if (serviceDescription.Location[0] === "Per-floor") {
                                    grouping = matching.groupPerFloor(serviceDescription.objectId, selectedSensors, features);
                                } else {
                                grouping = matching.groupPerRoom(serviceDescription.objectId, selectedSensors, features);
                                }
                            }
                        })
                        .then(() => this._dbCtx.insertObjects(Db.COLLECTION_GROUPING, grouping, true))
                        // .then(() => console.log("inserted grouping object in the DB"))
                        .then(() => this._advertiseDatabaseChange())
                        // .then(() => console.log("advertise Database Change"))
                        .catch(error => {
                        // Handle any errors, note that Async.inSeries fails fast 
                        });
                    } else {
                        grouping = matching.groupingNotPossible(serviceDescription);
                        this._dbCtx.insertObjects(Db.COLLECTION_GROUPING, grouping, true)
                        .then(() => this._advertiseDatabaseChange())
                        // .then(() => console.log("advertise Database Change"))
                        .catch(error => {
                        // Handle any errors, note that Async.inSeries fails fast 
                        });
                    }});

            });
    }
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
}
