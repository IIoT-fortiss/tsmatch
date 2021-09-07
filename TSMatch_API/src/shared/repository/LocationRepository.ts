import {DbContext} from "@coaty/core/db";

export class LocationRepository {
    static getSensorsByBuilding(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*4]-(b:Building)
            with b.address as buildingAddress, s as sensor, count(s) as sensorCount
            return buildingAddress, sensor`);
    }

    static getSensorsByFloor(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*3]-(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, s as sensor, count(s) as sensorCount
            return buildingAddress, floorName, sensor`);
    }

    static getSensorsByRoom(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*2]-(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, count(s) as sensorCount
            return buildingAddress, floorName, roomName, sensor`);
    }

    static getSensorsByDevice(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, t.objectId as thing, count(s) as sensorCount
            return buildingAddress, floorName, roomName, thing, sensor `);
    }

    static getFeatureOfInterest(dbContext: DbContext, thingObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (t:Thing {objectId: $thingObjectId})
            -[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            return r.name, f.name, b.name, b.address`, {
                thingObjectId: thingObjectId
            });
    }

    static getAllLocationNodes(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,f,b`);
    }
}
