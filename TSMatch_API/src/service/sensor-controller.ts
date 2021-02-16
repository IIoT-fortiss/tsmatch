/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * an API that receives service request and publishes observation based on the specified request
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */
// import { filterOp } from "@coaty/core";
import { DbContext } from "@coaty/core/db";
import { ThingSensorObservationObserverController} from "@coaty/core/sensor-things";
import { Subject } from "rxjs";
// import { map } from "rxjs/operators";
// import { Db } from "../shared/db";

export class SensorController extends ThingSensorObservationObserverController {
    private _sensorsSubscription = new Subject();
    private _sensorsDeadvertize = new Subject();
    private _allSensorsSubscription = new Subject();
    // private onlineThings: Thing[] = [];
    // private onlineSensors = [];
    private _dbCtx: DbContext;

    onInit() {
        super.onInit();
        this._dbCtx = new DbContext(this.runtime.databaseOptions["db"]);
    }

    onCommunicationManagerStarting() {
        super.onCommunicationManagerStarting();

        // Observe sensors
        this.observeSensors();
        // this.observeDeadvertizedSensors();
    }

    GetAllSensorsRaw(rawAllSensors) {
        rawAllSensors.subscribe(([topic, payload]) => {
            this._GetAllSensors(payload.toString());
        });
    }
    get sensorDeadvertizedObservable() {
        return this._sensorsDeadvertize.asObservable();
    }

    get sensorDiscoveryObservable() {
        return this._sensorsSubscription.asObservable();
    }

    get allSensorDiscoveryObservable() {
        return this._allSensorsSubscription.asObservable();
    }

    observeSensors() {
        let  locations = [];
        this._dbCtx.findObjects("feature")
                .then(iterator => iterator.forBatch(feature => { locations = feature; }));
        // Monitor information about changes in the currently registered sensors.
        return this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
            if (changeInfo.added.length !== 0) {
                changeInfo.added.forEach( sensor  => {
                    locations.forEach(location => {
                        if (location.parentObjectId === sensor["thing"].objectId) {
                            const payload = {sensor, location};
                            this._sensorsSubscription.next(payload);
                        }
                    });
                });
            } else if (changeInfo.removed.length !== 0) {
                changeInfo.removed.forEach( sensor => this._sensorsDeadvertize.next(sensor["thing"]));
            }
        });
    }

    _GetAllSensors(message) {
        let  locations = [];
        this._dbCtx.findObjects("feature")
                .then(iterator => iterator.forBatch(feature => {
                    console.log(feature);
                    locations = feature;
                    this.registeredSensorsChangeInfo$.subscribe(changeInfo => {
                        changeInfo.total.forEach( sensor  => {
                            console.log(sensor.name);
                            console.log(locations);
                            locations.forEach(location => {
                                if (location.parentObjectId === sensor["thing"].objectId) {
                                    console.log("enter the loop");
                                    const payload = {location , sensor};
                                    this._allSensorsSubscription.next(payload);
                                }
                            });
                        });
                    });
                }));
        console.log("Request for all sensor available received !!");
    }

    // observeDeadvertizedSensors() {
    //     this.communicationManager
    //         .observeDeadvertise()
    //         .pipe(map(event => event.data.objectIds))
    //         .subscribe(objectIds => {
    //             if (this.onlineThings.length !== 0) {
    //                 const offlineThings =  this.onlineThings.filter(t => objectIds.some(id => id === t.parentObjectId));
    //                 // console.log(offlineThings);
    //                 for ( const offlineThing of offlineThings ) {
    //                     // this._sensorsDeadvertize.next(offlineThing);
    //                     this._dbCtx.deleteObjectsById(Db.COLLECTION_THING, offlineThing.objectId);
    //                     this.onlineThings.forEach((val, index) =>  {
    //                         if (val.objectId === offlineThing.objectId) {
    //                             this.onlineThings.splice(index, 1);
    //                         }
    //                     });
    //                 }
    //                 const offlineSensors = this.onlineSensors.filter(t => objectIds.some(id => id === t.thing.parentObjectId));
    //                 for (const offlineSensor of offlineSensors) {
    //                     this._dbCtx.deleteObjectsById(Db.COLLECTION_SENSOR, offlineSensor.objectId);
    //                 }
    //             }
    //         });
    // }
}
