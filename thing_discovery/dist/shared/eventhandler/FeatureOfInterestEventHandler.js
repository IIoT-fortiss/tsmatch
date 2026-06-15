"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FeatureOfInterestEventHandler = void 0;
var FeatureOfInterestEventHandler = (function () {
    function FeatureOfInterestEventHandler() {
    }
    FeatureOfInterestEventHandler.featureOfInterestAddedHandler = function (dbContext, featureOfInterest) {
        this.queue.push(featureOfInterest);
        if (!this.working) {
            this.iterateLocationQueue(dbContext);
        }
    };
    FeatureOfInterestEventHandler.iterateLocationQueue = function (dbContext) {
        this.working = true;
        var featureOfInterest = this.queue.pop();
        if (featureOfInterest && featureOfInterest["metadata"]) {
            dbContext.callExtension("runQuery", "match (b:Building:Location {name: $buildingName, address: $buildingAddress}) return b", {
                buildingAddress: featureOfInterest["metadata"].building.address,
                buildingName: featureOfInterest["metadata"].building.name
            }).then(function (result) {
                if (result && result.length > 0) {
                    dbContext.callExtension("runQuery", "match (f:Floor:Location {name: $floorName})-[:AT_LOCATION]->(b:Building:Location {name: $buildingName, address: $buildingAddress}) return f", {
                        floorName: featureOfInterest["metadata"].floor,
                        buildingAddress: featureOfInterest["metadata"].building.address,
                        buildingName: featureOfInterest["metadata"].building.name
                    }).then(function (result) {
                        if (result && result.length > 0) {
                            dbContext.callExtension("runQuery", "match (r:Room:Location {name: $roomName})-[:AT_LOCATION]->(f:Floor:Location {name: $floorName})\n                                    -[:AT_LOCATION]->(b:Building:Location {name: $buildingName, address: $buildingAddress}) return r", {
                                floorName: featureOfInterest["metadata"].floor,
                                buildingAddress: featureOfInterest["metadata"].building.address,
                                buildingName: featureOfInterest["metadata"].building.name,
                                roomName: featureOfInterest["metadata"].room
                            }).then(function (result) {
                                if (!(result && result.length > 0)) {
                                    dbContext.callExtension("runQuery", "match (b:Building:Location {name:$buildingName, address: $buildingAddress})<-[:AT_LOCATION]-\n                                    (f:Floor:Location {name: $floorName})\n                                    create (r:Room:Location {name: $roomName, prov:'Location'})-[:AT_LOCATION]->(f)", {
                                        buildingAddress: featureOfInterest["metadata"].building.address,
                                        buildingName: featureOfInterest["metadata"].building.name,
                                        floorName: featureOfInterest["metadata"].floor,
                                        roomName: featureOfInterest["metadata"].room,
                                        featureOfInterestId: featureOfInterest["objectId"]
                                    }).then(function (result) {
                                        console.log("A new room added: ", featureOfInterest["metadata"]);
                                        FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                                    });
                                }
                                else {
                                    FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                                }
                            });
                        }
                        else {
                            dbContext.callExtension("runQuery", "match (b:Building:Location {name:$buildingName, address: $buildingAddress})\n                            create (b)<-[:AT_LOCATION]-(f:Floor:Location {name: $floorName})\n                            <-[:AT_LOCATION]-(r:Room:Location {name: $roomName})", {
                                buildingAddress: featureOfInterest["metadata"].building.address,
                                buildingName: featureOfInterest["metadata"].building.name,
                                floorName: featureOfInterest["metadata"].floor,
                                roomName: featureOfInterest["metadata"].room,
                                featureOfInterestId: featureOfInterest["objectId"]
                            }).then(function (result) {
                                console.log("Floor and room inserted: ", featureOfInterest["metadata"]);
                                FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                            });
                        }
                    });
                }
                else {
                    dbContext.callExtension("runQuery", "create (b:Building:Location {name:$buildingName, address: $buildingAddress})<-[:AT_LOCATION]-\n                                    (f:Floor:Location {name: $floorName})<-[:AT_LOCATION]-\n                                    (r:Room:Location {name: $roomName})", {
                        buildingAddress: featureOfInterest["metadata"].building.address,
                        buildingName: featureOfInterest["metadata"].building.name,
                        floorName: featureOfInterest["metadata"].floor,
                        roomName: featureOfInterest["metadata"].room,
                        featureOfInterestId: featureOfInterest["objectId"]
                    }).then(function (result) {
                        console.log("Location data inserted: ", featureOfInterest["metadata"]);
                        FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                    });
                }
            });
        }
        else {
            this.working = false;
        }
    };
    FeatureOfInterestEventHandler.matchSensorsToRooms = function (dbContext, featureOfInterest, attempt) {
        if (attempt === void 0) { attempt = 0; }
        if (attempt > 10) {
            FeatureOfInterestEventHandler.iterateLocationQueue(dbContext);
            return;
        }
        dbContext.callExtension("runQuery", "match (t:Thing {objectId: $parentObjectId}), (r:Room:Location {name: $roomName})-[:AT_LOCATION]->\n                (f:Floor:Location {name: $floorName})-[:AT_LOCATION]->(b:Building:Location {address: $buildingAddress})\n                merge (t)-[:AT_LOCATION]->(r) return t,r", {
            parentObjectId: featureOfInterest["parentObjectId"],
            roomName: featureOfInterest["metadata"].room,
            floorName: featureOfInterest["metadata"].floor,
            buildingAddress: featureOfInterest["metadata"].building.address
        }).then(function (result) {
            if (!(result && result.length > 0)) {
                setTimeout(FeatureOfInterestEventHandler.matchSensorsToRooms, 100, dbContext, featureOfInterest, ++attempt);
            }
            else {
                FeatureOfInterestEventHandler.iterateLocationQueue(dbContext);
            }
        });
    };
    FeatureOfInterestEventHandler.working = false;
    FeatureOfInterestEventHandler.queue = [];
    return FeatureOfInterestEventHandler;
}());
exports.FeatureOfInterestEventHandler = FeatureOfInterestEventHandler;

//# sourceMappingURL=FeatureOfInterestEventHandler.js.map
