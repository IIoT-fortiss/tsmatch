/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Includes Coaty sensor event handlers which interacts with the Neo4j DB
 * in order to query/insert/delete/update sensors, IoT things or groupings
 */

import {DbContext} from "@coaty/core/db";
import {JSONUtil} from "../util/JSONUtil";
import {ThingRepository} from "../repository/ThingRepository";

export class SensorEventHandler {
    static working = false;
    static queue = [];

    /**
     * Runs when a new sensor is discovered
     * @param communicationManager
     * @param eventId
     * @param dbContext
     * @param sensor
     */
    public static sensorAddedEventHandler(communicationManager, eventId, dbContext: DbContext, sensor) {
        // process sensor discoveries one by one, by adding them in a queue
        this.queue.push(sensor);
        if (!this.working) {
            this.iterateSensorQueue(communicationManager, eventId, dbContext);
            return;
        }
    }

    /**
     * Iterate over the sensor queue and process each discovery separately
     * @param communicationManager
     * @param eventId
     * @param dbContext
     */
    public static iterateSensorQueue(communicationManager, eventId, dbContext: DbContext) {
        this.working = true;
        // get thing and sensor objects and linearize them
        let sensor = this.queue.pop();
        if (!sensor) {
            this.working = false;
            return;
        }

        let thingObject = JSONUtil.linearize(sensor.thing);
        let sensorObject = JSONUtil.linearize(sensor);

        // check if the IoT thing exists
        ThingRepository.getIoTThingByObjectId(dbContext, thingObject["objectId"]).then(thing => {
            if (thing && thing.length > 0) {
                // get sensors of the IoT thing
                ThingRepository.getSensorByParentObjectId(dbContext, thingObject["objectId"]).then(sensorList => {
                    for (let index in sensorList) {
                        // check if the new sensor exists
                        if (sensorObject["objectId"] == sensorList[index]._fields[0].properties.objectId) {
                            console.warn("IoT Thing and sensor already exists!");
                            this.iterateSensorQueue(communicationManager, eventId, dbContext);
                            return;
                        }
                    }

                    // add the new sensor
                    dbContext.callExtension("runQuery",
                        `match (t:Thing {objectId: $thingObjectId})
                        create (s:Sensor)<-[:ATTACHED_TO]-(t)
                        set s=$sensor
                        return s`, {
                            thingObjectId: thingObject["objectId"],
                            sensor: sensorObject
                        })
                        .then(r => {
                            if (r == false) {
                                console.error("Failed to insert new sensor: ", sensorObject["objectId"]);
                            } else {
                                console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"])
                            }
                            this.iterateSensorQueue(communicationManager, eventId, dbContext);
                        })
                });
            } else {
                // insert IoT thing
                dbContext.callExtension("runQuery",
                    `create (s:Sensor)<-[:ATTACHED_TO]-(t:Thing)
                    set s=$sensor
                    set t=$thing
                    return t`, {
                        thing: thingObject,
                        sensor: sensorObject
                    })
                    .then(r => {
                        if (r == false) {
                            console.error("Failed to insert IoT Thing: ", thingObject["objectId"]);
                        } else {
                            console.log("Added a new IoT Environment thing: ", thingObject["name"] + " - " + thingObject["objectId"])
                            console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"]);
                        }
                        this.iterateSensorQueue(communicationManager, eventId, dbContext);
                    })
            }
        });
    }

    /**
     * Runs when a sensor is deadvertised.
     * Sensors and Things are intentionally kept in Neo4j so that INSTANCE_OF
     * and AT_LOCATION links survive Thing restarts. Only a DEADVERTIZE MQTT
     * message is published (done by SensorController, not here).
     * @param communicationManager
     * @param eventId
     * @param dbContext
     * @param sensor
     */
    public static sensorDeletedEventHandler(communicationManager, eventId, dbContext: DbContext, sensor) {
        const sensorObject = JSONUtil.linearize(sensor);
        console.log("Sensor offline (kept in Neo4j): ", sensorObject["name"], " - ", sensorObject["objectId"]);
    }
}
