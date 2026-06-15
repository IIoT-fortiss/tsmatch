"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LocationRepository = void 0;
var LocationRepository = (function () {
    function LocationRepository() {
    }
    LocationRepository.getSensorsByBuilding = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Sensor)-[*4]-(b:Building)\n            with b.address as buildingAddress, s as sensor, count(s) as sensorCount\n            return buildingAddress, sensor");
    };
    LocationRepository.getSensorsByFloor = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Sensor)-[*3]-(f:Floor)-[:AT_LOCATION]->(b:Building)\n            with b.address as buildingAddress, f.name as floorName, s as sensor, count(s) as sensorCount\n            return buildingAddress, floorName, sensor");
    };
    LocationRepository.getSensorsByRoom = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Sensor)-[*2]-(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)\n            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, count(s) as sensorCount\n            return buildingAddress, floorName, roomName, sensor");
    };
    LocationRepository.getSensorsByDevice = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)\n            with b.address as buildingAddress, f.name as floorName, r.name as roomName, s as sensor, t.objectId as thing, count(s) as sensorCount\n            return buildingAddress, floorName, roomName, thing, sensor ");
    };
    LocationRepository.getFeatureOfInterest = function (dbContext, thingObjectId) {
        return dbContext.callExtension("runQuery", "match (t:Thing {objectId: $thingObjectId})\n            -[:AT_LOCATION]->(r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building)\n            return r.name, f.name, b.name, b.address", {
            thingObjectId: thingObjectId
        });
    };
    LocationRepository.getAllLocationNodes = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (r:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,f,b");
    };
    return LocationRepository;
}());
exports.LocationRepository = LocationRepository;

//# sourceMappingURL=LocationRepository.js.map
