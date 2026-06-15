"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SensorEventHandler = void 0;
var JSONUtil_1 = require("../util/JSONUtil");
var ThingRepository_1 = require("../repository/ThingRepository");
var Events_1 = require("../../service/Events");
var SensorEventHandler = (function () {
    function SensorEventHandler() {
    }
    SensorEventHandler.sensorAddedEventHandler = function (communicationManager, eventId, dbContext, sensor) {
        this.queue.push(sensor);
        if (!this.working) {
            this.iterateSensorQueue(communicationManager, eventId, dbContext);
            return;
        }
    };
    SensorEventHandler.iterateSensorQueue = function (communicationManager, eventId, dbContext) {
        var _this = this;
        this.working = true;
        var sensor = this.queue.pop();
        if (!sensor) {
            this.working = false;
            return;
        }
        var thingObject = JSONUtil_1.JSONUtil.linearize(sensor.thing);
        var sensorObject = JSONUtil_1.JSONUtil.linearize(sensor);
        ThingRepository_1.ThingRepository.getIoTThingByObjectId(dbContext, thingObject["objectId"]).then(function (thing) {
            if (thing && thing.length > 0) {
                ThingRepository_1.ThingRepository.getSensorByParentObjectId(dbContext, thingObject["objectId"]).then(function (sensorList) {
                    for (var index in sensorList) {
                        if (sensorObject["objectId"] == sensorList[index]._fields[0].properties.objectId) {
                            console.warn("IoT Thing and sensor already exists!");
                            _this.iterateSensorQueue(communicationManager, eventId, dbContext);
                            return;
                        }
                    }
                    dbContext.callExtension("runQuery", "match (t:Thing {objectId: $thingObjectId})\n                        create (s:Sensor)<-[:ATTACHED_TO]-(t)\n                        set s=$sensor\n                        return s", {
                        thingObjectId: thingObject["objectId"],
                        sensor: sensorObject
                    })
                        .then(function (r) {
                        if (r == false) {
                            console.error("Failed to insert new sensor: ", sensorObject["objectId"]);
                        }
                        else {
                            console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"]);
                        }
                        _this.iterateSensorQueue(communicationManager, eventId, dbContext);
                    });
                });
            }
            else {
                dbContext.callExtension("runQuery", "create (s:Sensor)<-[:ATTACHED_TO]-(t:Thing)\n                    set s=$sensor\n                    set t=$thing\n                    return t", {
                    thing: thingObject,
                    sensor: sensorObject
                })
                    .then(function (r) {
                    if (r == false) {
                        console.error("Failed to insert IoT Thing: ", thingObject["objectId"]);
                    }
                    else {
                        console.log("Added a new IoT Environment thing: ", thingObject["name"] + " - " + thingObject["objectId"]);
                        console.log("Added a new sensor: ", sensorObject["name"] + " - " + sensorObject["objectId"]);
                    }
                    _this.iterateSensorQueue(communicationManager, eventId, dbContext);
                });
            }
        });
    };
    SensorEventHandler.sensorDeletedEventHandler = function (communicationManager, eventId, dbContext, sensor) {
        var _this = this;
        if (this.working == true) {
            setTimeout(function () {
                _this.sensorDeletedEventHandler(communicationManager, eventId, dbContext, sensor);
            }, 100);
            return;
        }
        this.working = true;
        var sensorObject = JSONUtil_1.JSONUtil.linearize(sensor);
        var thingObject = JSONUtil_1.JSONUtil.linearize(sensor.thing);
        ThingRepository_1.ThingRepository.deleteSensorByObjectId(dbContext, sensorObject["objectId"]).then(function (result) {
            console.log("Sensor is deleted: ", sensorObject["name"], " - ", sensorObject["objectId"]);
            ThingRepository_1.ThingRepository.getSensorByParentObjectId(dbContext, sensorObject["parentObjectId"]).then(function (sensorList) {
                if (sensorList.length == 0) {
                    ThingRepository_1.ThingRepository.deleteThingByObjectId(dbContext, thingObject["objectId"]).then(function (result) {
                        console.log("IoT Thing is deleted: ", thingObject["name"], " - ", thingObject["objectId"]);
                        _this.working = false;
                        Events_1.Events._advertiseDatabaseChange(communicationManager, eventId);
                    });
                }
                else {
                    _this.working = false;
                }
            });
        });
    };
    SensorEventHandler.working = false;
    SensorEventHandler.queue = [];
    return SensorEventHandler;
}());
exports.SensorEventHandler = SensorEventHandler;

//# sourceMappingURL=SensorEventHandler.js.map
