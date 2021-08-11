import {DbContext} from "@coaty/core/db";

export class LocationRepository {
    static getSensorsByBuilding(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*4]-(b:Building)
            with b.address as buildingAddress, s as sensorObject, count(s) as sensorCount
            return buildingAddress, sensorObject`);
    }

    static getSensorsByFloor(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*3]-(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, s as sensorObject, count(s) as sensorCount
            return buildingAddress, floorName, sensorObject`);
    }

    static getSensorsByRoom(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)-[*2]-(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensorObject, count(s) as sensorCount
            return buildingAddress, floorName, roomName, sensorObject`);
    }

    static getSensorsByDevice(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensorObject, t.objectId as thing, count(s) as sensorCount
            return buildingAddress, floorName, roomName, thing, sensorObject `);
    }

    static getFeatureOfInterest(dbContext: DbContext, sensorObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor {objectId: $sensorObjectId})
            -[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)
            return s.objectId, r.name, f.name, b.name`, {
                sensorObjectId: sensorObjectId
            });
    }
}
