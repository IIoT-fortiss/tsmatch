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
exports.FeatureOfInterestController = void 0;
var core_1 = require("@coaty/core");
var db_1 = require("@coaty/core/db");
var sensor_things_1 = require("@coaty/core/sensor-things");
var operators_1 = require("rxjs/operators");
var FeatureOfInterestEventHandler_1 = require("../shared/eventhandler/FeatureOfInterestEventHandler");
var FeatureOfInterestController = (function (_super) {
    __extends(FeatureOfInterestController, _super);
    function FeatureOfInterestController() {
        return _super !== null && _super.apply(this, arguments) || this;
    }
    FeatureOfInterestController.prototype.onInit = function () {
        _super.prototype.onInit.call(this);
        this._dbCtx = new db_1.DbContext(this.runtime.databaseOptions["neo4j"]);
    };
    FeatureOfInterestController.prototype.resolveSensorThingsObject = function (objectId) {
        return this.resolveObject(objectId)
            .pipe(operators_1.timeout(5000));
    };
    FeatureOfInterestController.prototype.onCommunicationManagerStarting = function () {
        _super.prototype.onCommunicationManagerStarting.call(this);
        this._observeAdvertiseSensor();
        this._discoverFeatureOfInterest();
    };
    FeatureOfInterestController.prototype._observeAdvertiseSensor = function () {
        var _this = this;
        return this.communicationManager
            .observeAdvertiseWithObjectType(sensor_things_1.SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST)
            .subscribe(function (event) {
            var featureOfInterest = event.data.object;
            FeatureOfInterestEventHandler_1.FeatureOfInterestEventHandler.featureOfInterestAddedHandler(_this._dbCtx, featureOfInterest);
        });
    };
    FeatureOfInterestController.prototype._discoverFeatureOfInterest = function () {
        var _this = this;
        return this.communicationManager.publishDiscover(core_1.DiscoverEvent
            .withObjectTypes([sensor_things_1.SensorThingsTypes.OBJECT_TYPE_FEATURE_OF_INTEREST]))
            .subscribe(function (event) {
            var featureOfInterest = event.data.object;
            FeatureOfInterestEventHandler_1.FeatureOfInterestEventHandler.featureOfInterestAddedHandler(_this._dbCtx, featureOfInterest);
        });
    };
    return FeatureOfInterestController;
}(core_1.ObjectCacheController));
exports.FeatureOfInterestController = FeatureOfInterestController;

//# sourceMappingURL=FeatureOfInterestController.js.map
