/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */
import { DbContext } from "@coaty/core/db";
// import { Thing, ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Thing, ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Subject } from "rxjs";
import { map } from "rxjs/operators";
import { Db } from "../shared/db";

// export class SensorController extends ObjectCacheController<CoatyObject> {
export class SensorController extends ThingSensorObservationObserverController {
    private _sensorsSubscription = new Subject();
    private _sensorsDeadvertize = new Subject();
    private onlineThings: Thing[] = [];
    private onlineSensors = [];
    private _dbCtx: DbContext;
    // private i = 0;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Observe sensors
        this.observeSensors();
        this.observeDeadvertizedSensors();
    }

    get sensorDeadvertizedObservable() {
        return this._sensorsDeadvertize.asObservable();
    }

    get sensorDiscoveryObservable() {
        return this._sensorsSubscription.asObservable();
    }

    observeSensors() {
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            // console.log(this.i, "--------------------------------------------");
            // console.log("removed", changeInfo.removed.length);
            // console.log("added",  changeInfo.added.length);
            // console.log("total",  changeInfo.total.length);
            // console.log("changed", changeInfo.changed.length);
            // this.i++;
            changeInfo.total.forEach( sensor =>
                this.onlineSensors.push(sensor),
            );
            changeInfo.total.forEach( sensor =>
                this.onlineThings.push(sensor["thing"] as Thing),
            );
            changeInfo.total.forEach( sensor  =>
                // this.sen.add(sensor),
                // console.log("sensor discovered", sensor),
                this._sensorsSubscription.next(sensor),
            );
        });
    }

    observeDeadvertizedSensors() {
        this.communicationManager
            .observeDeadvertise()
            .pipe(map(event => event.data.objectIds))
            .subscribe(objectIds => {
                if (this.onlineThings.length !== 0) {
                    const offlineThings =  this.onlineThings.filter(t => objectIds.some(id => id === t.parentObjectId));
                    // console.log(offlineThings);
                    for ( const offlineThing of offlineThings ) {
                        this._sensorsDeadvertize.next(offlineThing);
                        this._dbCtx.deleteObjectsById(Db.COLLECTION_THING, offlineThing.objectId);
                        this.onlineThings.forEach((val, index) =>  {
                            if (val.objectId === offlineThing.objectId) {
                                this.onlineThings.splice(index, 1);
                            }
                        });
                    }
                    const offlineSensors = this.onlineSensors.filter(t => objectIds.some(id => id === t.thing.parentObjectId));
                    for (const offlineSensor of offlineSensors) {
                        this._dbCtx.deleteObjectsById(Db.COLLECTION_SENSOR, offlineSensor.objectId);
                    }
                }
            });
    }
}
