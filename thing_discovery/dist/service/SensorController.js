"use strict";
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (b.hasOwnProperty(p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SensorController = void 0;
var db_1 = require("@coaty/core/db");
var sensor_things_1 = require("@coaty/core/sensor-things");
var ThingRepository_1 = require("../shared/repository/ThingRepository");
var LocationRepository_1 = require("../shared/repository/LocationRepository");
var JSONUtil_1 = require("../shared/util/JSONUtil");
var SensorEventHandler_1 = require("../shared/eventhandler/SensorEventHandler");
var SensorController = (function (_super) {
    __extends(SensorController, _super);
    function SensorController() {
        var _this = _super !== null && _super.apply(this, arguments) || this;
        _this.sensorQueue = [];
        _this.isWorking = false;
        return _this;
    }
    SensorController.prototype.onInit = function () {
        _super.prototype.onInit.call(this);
        this._dbCtx = new db_1.DbContext(this.runtime.databaseOptions["neo4j"]);
    };
    SensorController.prototype.onCommunicationManagerStarting = function () {
        var _this = this;
        _super.prototype.onCommunicationManagerStarting.call(this);
        this.communicationManager
            .observeRaw(process.env.TOPIC_REQUEST_DISCOVERY_ALL)
            .subscribe(function (topicWithPayload) { return _this._GetAllSensors(topicWithPayload.toString()); });
        this.registeredSensorsChangeInfo$.subscribe(function (changeInfo) {
            if (changeInfo.added.length !== 0) {
                changeInfo.added.forEach(function (sensor) {
                    SensorEventHandler_1.SensorEventHandler.sensorAddedEventHandler(_this.communicationManager, _this.runtime.newUuid(), _this._dbCtx, sensor);
                    _this.sensorQueue.push(sensor);
                    if (!_this.isWorking) {
                        _this.isWorking = true;
                        _this.observeSensors();
                    }
                });
            }
            else if (changeInfo.removed.length !== 0) {
                changeInfo.removed.forEach(function (sensor) {
                    SensorEventHandler_1.SensorEventHandler.sensorDeletedEventHandler(_this.communicationManager, _this.runtime.newUuid(), _this._dbCtx, sensor);
                    _this.communicationManager
                        .publishRaw(process.env.TOPIC_DEADVERTIZE, JSON.stringify(sensor["thing"]));
                });
            }
        });
        this.sensorObservation$.subscribe(function (_a) {
            var obs = _a.obs, sensor = _a.sensor;
            obs["sensorId"] = obs["parentObjectId"];
            delete obs["parentObjectId"];
            _this.communicationManager.publishRaw(process.env.TOPIC_RAW_OBSERVATION, JSON.stringify(obs));
        });
    };
    SensorController.prototype.observeSensors = function () {
        var _this = this;
        var sensor = this.sensorQueue.pop();
        if (!sensor) {
            this.isWorking = false;
            return;
        }
        sensor = JSONUtil_1.JSONUtil.linearize(sensor);
        LocationRepository_1.LocationRepository.getFeatureOfInterest(this._dbCtx, sensor["thing_objectId"]).then(function (result) {
            if (result.length > 0) {
                var location = {
                    room: result[0]._fields[0],
                    floor: result[0]._fields[1],
                    building: {
                        name: result[0]._fields[2],
                        address: result[0]._fields[3],
                    },
                };
                var payload = { sensor: sensor, location: location };
                _this.communicationManager
                    .publishRaw(process.env.TOPIC_DISCOVERY, JSON.stringify(payload));
                _this.observeSensors();
            }
            else {
                _this.sensorQueue.push(sensor);
                setTimeout(function () { return _this.observeSensors(); }, 50);
            }
        });
    };
    SensorController.prototype._GetAllSensors = function (message) {
        var _this = this;
        ThingRepository_1.ThingRepository.getAllSensors(this._dbCtx).then(function (result) {
            result.forEach(function (sensorData) {
                var sensor = sensorData._fields[0].properties;
                LocationRepository_1.LocationRepository.getFeatureOfInterest(_this._dbCtx, sensor.parentObjectId).then(function (result) {
                    var location = {
                        room: result[0]._fields[0],
                        floor: result[0]._fields[1],
                        building: {
                            name: result[0]._fields[2],
                            address: result[0]._fields[3],
                        },
                    };
                    var payload = { sensor: sensor, location: location };
                    _this.communicationManager
                        .publishRaw(process.env.TOPIC_RESPONSE_DISCOVERY_ALL, JSON.stringify(payload));
                });
            });
        });
        console.log("Request for all sensor available received !!");
    };
    return SensorController;
}(sensor_things_1.ThingSensorObservationObserverController));
exports.SensorController = SensorController;

//# sourceMappingURL=SensorController.js.map
