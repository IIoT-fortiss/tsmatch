"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ThingRepository = void 0;
var ThingRepository = (function () {
    function ThingRepository() {
    }
    ThingRepository.getIoTThingByObjectId = function (dbContext, objectId) {
        return dbContext.callExtension("runQuery", "match (t:Thing {objectId: $objectId}) return t", {
            objectId: objectId
        });
    };
    ThingRepository.getSensorByParentObjectId = function (dbContext, parentObjectId) {
        return dbContext.callExtension("runQuery", "match (s:Sensor {parentObjectId: $parentObjectId}) return s", {
            parentObjectId: parentObjectId
        });
    };
    ThingRepository.deleteSensorByObjectId = function (dbContext, objectId) {
        return dbContext.callExtension("runQuery", "match (s:Sensor {objectId: $objectId}) detach delete s", {
            objectId: objectId
        });
    };
    ThingRepository.deleteThingByObjectId = function (dbContext, objectId) {
        return dbContext.callExtension("runQuery", "match (t:Thing {objectId: $objectId})-[r]->(:Room),\n                (t2:Thing {objectId: $objectId}) delete r,t,t2", {
            objectId: objectId
        });
    };
    ThingRepository.getAllSensors = function (dbContext) {
        return dbContext.callExtension("runQuery", "match (s:Sensor) return s");
    };
    ThingRepository.getSensorsByAp = function (dbContext, ontologyNodes) {
        var query = "";
        var variables = {};
        for (var i = 0; i < ontologyNodes.length; i++) {
            query += "match (s:Sensor)-[r]-(o:Ontology) where o.name = $variable" + i.toString();
            if (i != (ontologyNodes.length - 1)) {
                query += " with s ";
            }
            else {
                query += " return s";
            }
            variables["variable" + i.toString()] = ontologyNodes[i];
        }
        return dbContext.callExtension("runQuery", query, variables);
    };
    return ThingRepository;
}());
exports.ThingRepository = ThingRepository;

//# sourceMappingURL=ThingRepository.js.map
