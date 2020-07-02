import { AdvertiseEvent} from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import { Thing, ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Subscription } from "rxjs";
import { Db } from "../shared/db";
import {modelTypes,  ObservationResults } from "../shared/models";




export class SensorController extends ThingSensorObservationObserverController {
    public static  observations;
    private _sensorsSubscription: Subscription;
    // private _observationSubscription: Subscription;
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Observe sensors
        this._sensorsSubscription = this.observeSensors();
        this._observeAdvertiseLog();
    }

    onCommunicationManagerStopping() {
        super.onCommunicationManagerStopping();

        this._sensorsSubscription?.unsubscribe();
    }

    observeSensors() {
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            // console.log("New Sensors added", JSON.stringify(changeInfo.added));
            // const sensor = changeInfo.added as Sensor;
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_SENSOR, sensor, true));
            changeInfo.added.forEach(sensor => this._dbCtx.insertObjects(Db.COLLECTION_THING, sensor["thing"] as Thing, true));
            changeInfo.removed.forEach(sensor => this._dbCtx.deleteObjectsById(Db.COLLECTION_SENSOR, sensor.objectId));
            changeInfo.removed.forEach(sensor => this._dbCtx.deleteObjectsById(Db.COLLECTION_THING, sensor["thing"].objectId));
            changeInfo.removed.forEach(sensor => console.log(sensor["thing"] as Thing));
            changeInfo.removed.forEach(sensor => console.log(sensor));
            // console.log("Sensors changed", JSON.stringify(changeInfo.changed));
            // console.log("Sensors total (after changes)", JSON.stringify(changeInfo.total));

            // Access the Thing objects associated with added/removed/changed/total sensors.
            // --changeInfo.added.forEach(sensor => console.log(sensor["thing"] as Thing));
            // changeInfo.removed.forEach(sensor => console.log(sensor["thing"] as Thing));
            // changeInfo.changed.forEach(sensor => console.log(sensor["thing"] as Thing));
            // changeInfo.total.forEach(sensor => console.log(sensor["thing"] as Thing));
            // this.observeGrouping();
        });
    }
    // observeObservations() {
    //     // Monitor incoming sensor observations.
    //     return this.sensorObservation$.subscribe(({ obs, sensor }) => {
    //         SensorController.observations = obs;
    //         console.log("Incoming observation for sensor", obs as Observation);
    //         // observations = ${JSON.stringify(obs)} result=${obs.result} phenomenonTime=${obs.phenomenonTime};
    //         // this._dbCtx.insertObjects(Db.COLLECTION_FEATUREOFINTEREST,  SensorController.observations as Observation, true);
    //     });
    // }
    private _observeAdvertiseLog() {
        console.log("_observeAdvertiseLog");
        const notProcessedGroupings = [];
        let groupings = [];
        this.communicationManager
            // Observe advertized event of type Database Change sent when a change in the DB collection grouping occurs 
            .observeAdvertiseWithObjectType(modelTypes.OBJECT_TYPE_DATABASE_CHANGE)
            .subscribe(event => {
                console.log("observed DB change", event.data.object);
                // query DB collection grouping & select groupings that haven't been processed yet
                this._dbCtx.findObjects("grouping")
                    .then(iterator => iterator.forBatch(grouping => {
                        groupings = grouping;
                    }))
                    .then(() => {
                        groupings.forEach((group, index) => {
                             if (group.status === "not_processed" && group.name === "groupingNotPossible" ) {
                                 for (const gr of group.grouping) {
                                    gr.values = [];
                                    notProcessedGroupings.push(group);
                                    group.status = "processed";
                                }
                            }
                        });
                    })
                    // Subscribe to sensor observations with sensor ObjectID matching the one in the grouping
                    .then(() => {
                        if (notProcessedGroupings.length !== 0) {
                            console.log("not yet processed groupings are: ", notProcessedGroupings);
                            this.sensorObservation$.subscribe(({ obs, sensor }) => {
                            // console.log("observation observed", obs);
                            for (const notProcessedGrouping of notProcessedGroupings) {
                                // console.log("notProcessedGrouping", notProcessedGrouping);
                                for (const grouping of notProcessedGrouping.grouping) {
                                    for (const sensorObjectId of grouping.sensorObjectId) {
                                        // console.log("notProcessedGrouping.grouping.sensorObjectId", sensorObjectId);
                                        if (sensorObjectId === sensor.objectId) {
                                            // const resu = {
                                            //     sensorId: sensor.objectId,
                                            //     value: obs.result,
                                            // };
                                            grouping.values.push( obs.result);
                                            console.log("obs results in values array are: ", grouping.values, obs.result);
                                            // sensorObservationsResults.push(resu);
                                        }
                                    }
                                }
                            }
                            // console.log("grouped ObservationsResults", sensorObservationsResults);
                        });
                    }
                });
            });

        setInterval(() => {
                for (const grouping of notProcessedGroupings) {
                    grouping.grouping.forEach( (group, i) => {
                        const average = arr => arr.reduce( ( p, c ) => p + c, 0 ) / arr.length;
                        console.log("average value in groupping in" , group, " is : ", average(group.values));
                        if (group.values.length !== 0) {
                            this._advertiseDatabaseChange(group, average(group.values));
                            group.values = [];
                        }
                    });
                }
        }, 20000);

    }
    private _advertiseDatabaseChange( gr , res) {
        const obs: ObservationResults = {
            name: "observationResults",
            objectId: this.runtime.newUuid(),
            objectType: modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: gr,
            results: res,
        };
        this.communicationManager.publishAdvertise(AdvertiseEvent.withObject(obs));
    }
}

