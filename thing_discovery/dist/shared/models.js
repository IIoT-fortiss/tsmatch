"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ServieTaskRequestPriority = exports.modelTypes = void 0;
exports.modelTypes = {
    OBJECT_TYPE_SERVICE_DESCRIPTION: "coaty.sensorthings.ServiceDescription",
    OBJECT_TYPE_DATABASE_CHANGE: "coaty.DatabaseChange",
    OBJECT_TYPE_OBSERVATION_RESULTS: "coaty.sensorthings.Observationresults",
    OBJECT_TYPE_GROUPING: "coaty.SensorGrouping",
};
var ServieTaskRequestPriority;
(function (ServieTaskRequestPriority) {
    ServieTaskRequestPriority[ServieTaskRequestPriority["Low"] = 0] = "Low";
    ServieTaskRequestPriority[ServieTaskRequestPriority["Medium"] = 1] = "Medium";
    ServieTaskRequestPriority[ServieTaskRequestPriority["High"] = 2] = "High";
    ServieTaskRequestPriority[ServieTaskRequestPriority["Critical"] = 3] = "Critical";
})(ServieTaskRequestPriority = exports.ServieTaskRequestPriority || (exports.ServieTaskRequestPriority = {}));

//# sourceMappingURL=models.js.map
