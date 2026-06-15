"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Events = void 0;
var models_1 = require("../shared/models");
var core_1 = require("@coaty/core");
var Events = (function () {
    function Events() {
    }
    Events._advertiseDatabaseChange = function (communicationManager, eventId) {
        var change = {
            name: "GROUPING_CHANGED",
            objectId: eventId,
            objectType: models_1.modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: true,
            hasTaskChanged: true,
        };
        communicationManager.publishAdvertise(core_1.AdvertiseEvent.withObject(change));
    };
    Events._advertiseGroupingOnRestart = function (communicationManager, eventId) {
        var change = {
            name: "GROUPING_CHANGED",
            objectId: eventId,
            objectType: models_1.modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: false,
            hasTaskChanged: false,
        };
        communicationManager.publishAdvertise(core_1.AdvertiseEvent.withObject(change));
    };
    Events._advertiseAverageObsResults = function (communicationManager, eventId, grouping, observationResults, timestamp) {
        var obs = {
            name: "observationResults",
            objectId: eventId,
            objectType: models_1.modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: grouping,
            results: observationResults,
            timestamp: timestamp,
        };
        communicationManager.publishAdvertise(core_1.AdvertiseEvent.withObject(obs));
    };
    return Events;
}());
exports.Events = Events;

//# sourceMappingURL=Events.js.map
