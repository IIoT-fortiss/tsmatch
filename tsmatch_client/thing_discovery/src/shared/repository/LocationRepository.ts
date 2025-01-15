/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * DB operations related with location of the sensors/iot things
 */

import {DbContext} from "@coaty/core/db";

/**
 * Location related db operations
 */
export class LocationRepository {
    /**
     * get sensors and group by building
     * @param dbContext
     */
    static getSensorsByBuilding(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*4]-(b:Building)
            with b.address as buildingAddress, s as sensor, count(s) as sensorCount
            return buildingAddress, sensor`);
    }

    /**
     * get sensors and group by floor
     * @param dbContext
     */
    static getSensorsByFloor(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*3]-(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, s as sensor, count(s) as sensorCount
            return buildingAddress, floorName, sensor`);
    }

    /**
     * get sensors and group by room
     * @param dbContext
     */
    static getSensorsByRoom(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*2]-(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, count(s) as sensorCount
            return buildingAddress, floorName, roomName, sensor`);
    }

    /**
     * get sensors and group by iot thing
     * @param dbContext
     */
    static getSensorsByDevice(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, t.objectId as thing, count(s) as sensorCount
            return buildingAddress, floorName, roomName, thing, sensor `);
    }



    /**
     * Get featureOfInterest(location) of a given iot thing
     * @param dbContext
     * @param thingObjectId
     */
    static getFeatureOfInterest(dbContext: DbContext, thingObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (t:Thing {objectId: $thingObjectId})
            -[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            return r.name, f.name, b.name, b.address`, {
                thingObjectId: thingObjectId
            });
    }

    /**
     * get a list of all location nodes
     * @param dbContext
     */
    static getAllLocationNodes(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,f,b`);
    }
}
