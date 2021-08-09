/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.0
 * Includes Coaty sensor event handlers which interacts with the Neo4j DB
 * in order to query/insert/delete/update sensors, IoT things or groupings
 */

import {DbContext} from "@coaty/core/db";
import {JSONUtil} from "../util/JSONUtil";
import {ThingRepository} from "../repository/ThingRepository";

export class SensorEventHandler {
    static working;

    public static sensorAddedEventHandler(dbContext: DbContext, sensor) {
        if (this.working == true) {
            setTimeout(this.sensorAddedEventHandler, 100, dbContext, sensor);
            return;
        }

        this.working = true;
        // get thing and sensor objects and linearize them
        let thingObject = JSONUtil.linearize(sensor.thing);
        let sensorObject = JSONUtil.linearize(sensor);

        ThingRepository.getIoTThingByObjectId(dbContext, thingObject["objectId"]).then(thing => {
            if (thing && thing.length > 0) {
                ThingRepository.getSensorByParentObjectId(dbContext, thingObject["objectId"]).then(sensorList => {
                    for (let index in sensorList) {
                        if (sensorObject["objectId"] == sensorList[index]._fields[0].properties.objectId) {
                            console.warn("IoT Thing and sensor already exists!");
                            this.working = false;
                            return;
                        }
                    }

                    dbContext.callExtension("runQuery",
                        `with apoc.convert.fromJsonMap($sensor) as sensorObject
                        match (t:Thing {objectId: $thingObjectId})
                        create (s:Sensor)<-[:hadMember]-(t)
                        set s=sensorObject
                        return s`, {
                            thingObjectId: thingObject["objectId"],
                            sensor: JSON.stringify(sensorObject)
                        })
                        .then(r => {
                            this.working = false;
                            if (r == false) {
                                console.error("Failed to insert new sensor: ", sensorObject["objectId"]);
                            } else {
                                console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"])
                            }
                        })
                });
            } else {
                // insert IoT thing
                dbContext.callExtension("runQuery",
                    `with apoc.convert.fromJsonMap($thing) as thingObject,
                    apoc.convert.fromJsonMap($sensor) as sensorObject
                    create (s:Sensor)<-[:hadMember]-(t:Thing)
                    set s=sensorObject
                    set t=thingObject
                    return t`, {
                        thing: JSON.stringify(thingObject),
                        sensor: JSON.stringify(sensorObject)
                    })
                    .then(r => {
                        this.working = false;
                        if (r == false) {
                            console.error("Failed to insert IoT Thing: ", thingObject["objectId"]);
                        } else {
                            console.log("Added a new IoT Environment thing: ", thingObject["name"] + " - " + thingObject["objectId"])
                            console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"]);
                        }
                    })
            }
        });
    }

    public static sensorDeletedEventHandler(dbContext: DbContext, sensor) {
        if (this.working == true) {
            setTimeout(this.sensorDeletedEventHandler, 100, dbContext, sensor);
            return;
        }

        this.working = true;
        let sensorObject = JSONUtil.linearize(sensor);
        let thingObject = JSONUtil.linearize(sensor.thing);

        ThingRepository.deleteSensorByObjectId(dbContext, sensorObject["objectId"]).then(result => {
            console.log("Sensor is deleted: ", sensorObject["name"], " - ", sensorObject["objectId"]);
            ThingRepository.getSensorByParentObjectId(dbContext, sensorObject["parentObjectId"]).then(sensorList => {
                if (sensorList.length == 0) {
                    ThingRepository.deleteThingByObjectId(dbContext, thingObject["objectId"]).then(result => {
                        console.log("IoT Thing is deleted: ", thingObject["name"], " - ", thingObject["objectId"]);
                        this.working = false;
                    });
                } else {
                    this.working = false;
                }
            })
        });
    }
}
