/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * matching and grouping functions
 * Uses natural and StringSimilarity libreries
 */

import * as natural from "natural";
import * as stringSimilarity from "string-similarity";
import {modelTypes } from "../shared/models";

// grouping based on the functionality required by the service request e.g. temperature, presure ...
export function matchBasedOnTFidF(serviceDescription, deviceDescription: any[]) {
    const TfIdf = natural.TfIdf;
    const tfidf = new TfIdf();
    const results = [];
    let val = "non";
    console.log(serviceDescription.FeatureOfInterest);
    tfidf.addDocument(serviceDescription.FeatureOfInterest.toString());

    tfidf.tfidfs("temperature heat climate",  (i, measure) => {
        console.log("temperature", measure);
        if (measure >= 0.2) {
            val = "Temperature";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("humidity water moisture wetness dampness moistness", (i, measure) => {
        console.log("humidity", measure);
        if (measure >= 0.2) {
            val = "Humidity";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("people headcount person", (i, measure) => {
        console.log("Headcount", measure);
        if (measure >= 0.2) {
            val = "Headcount";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("pressure  ", (i, measure) => {
        console.log("Pressure", measure);
        if (measure >= 0.2) {
            val = "Pressure";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("air CO2 purity pollutant gas", (i, measure) => {
        console.log("CO2", measure);
        if (measure >= 0.2) {
            val = "CO2 concentration";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("sound volume", (i, measure) => {
        console.log("Volume", measure);
        if (measure >= 0.2) {
            val = "Volume";
        }
    });
    // tslint:disable-next-line: only-arrow-functions
    tfidf.tfidfs("particulate air quality pm particulate matter", (i, measure) => {
        console.log("Particulate", measure);
        if (measure >= 0.2) {
            val = "Particulate";
        }
    });

    for (const deviceDescript of deviceDescription) {
        console.log("final matching result", stringSimilarity.compareTwoStrings(val, deviceDescript.observedProperty.name));
        if (stringSimilarity.compareTwoStrings(val, deviceDescript.observedProperty.name) > 0.8) {
        // if (deviceDescript.observedProperty.name === val) {
            results.push(deviceDescript);
        }
    }
    return results;
}

export function matchBasedOnStringSimilarity(serviceDescription, deviceDescription: any[]) {
        const results = [];
        for (const deviceDescript of deviceDescription) {
            if (stringSimilarity.compareTwoStrings(serviceDescription.FeatureOfInterest[0], deviceDescript.observedProperty.name) > 0.8) {
                results.push(deviceDescript);
            }}
        return results;
}
// Grouping available Things based on location: grouping per building
export function groupPerBuilding(serviceObjectId, featureOfInterest,  deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerBuilding = {
        name: "groupingPerBuilding",
        objectId : uuid.v4(),
        status: "not_processed",
        featureOfInterest: featureOfInterest,
        parentObject: serviceObjectId,
        objectType: modelTypes.OBJECT_TYPE_GROUPING,
        coreType: "CoatyObject",
        grouping: [],
    };
    // console.log("current status of groupPerBuilding ", (groupPerBuilding));
    for (const deviceDescript of deviceDescription) {
        for (const feature of features) {
            if (feature.parentObjectId === deviceDescript.thing.objectId) {
                const building = {buildingName: "", sensorObjectId: [] };
                if (groupPerBuilding.grouping.length === 0) {
                    building.buildingName = feature.metadata.building; building.sensorObjectId.push(deviceDescript.objectId);
                    groupPerBuilding.grouping.push(building);
                } else {
                    const index = compareBuilding(groupPerBuilding.grouping, feature.metadata.building);
                    if (index === -1) {
                        building.buildingName = feature.metadata.building; building.sensorObjectId.push(deviceDescript.objectId);
                        groupPerBuilding.grouping.push(building);
                    } else {
                        groupPerBuilding.grouping[index].sensorObjectId.push(deviceDescript.objectId);
                    }
                }
            }
        }
    }
    return groupPerBuilding;

    function compareBuilding(buildingGrouping, location) {
        let value = -1;
        buildingGrouping.forEach((group, index) => {
            if (group.buildingName === location) {
                value = index;
            }
        });
        return value;
    }
}
// Grouping available Things based on location: grouping per floor
export function groupPerFloor(serviceObjectId, featureOfInterest, deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerFloor = {
        name: "groupingPerFloor",
        objectId : uuid.v4(),
        status: "not_processed",
        featureOfInterest: featureOfInterest,
        parentObject: serviceObjectId,
        objectType: modelTypes.OBJECT_TYPE_GROUPING,
        coreType: "CoatyObject",
        grouping: [],
    };
    for (const deviceDescript of deviceDescription) {
        console.log("devices: ", deviceDescript.name);
        for (const feature of features) {
            if (feature.parentObjectId === deviceDescript.thing.objectId) {
                const floor = {buildingName: "", floorName: "", sensorObjectId: []};
                if (groupPerFloor.grouping.length === 0) {
                    floor.buildingName = feature.metadata.building;
                    floor.floorName = feature.metadata.floor;
                    floor.sensorObjectId.push(deviceDescript.objectId);
                    groupPerFloor.grouping.push(floor);
                    console.log("floor selected grouping is 0: ", floor);
                } else {
                    const index = compareFloor(groupPerFloor.grouping, feature);
                    if (index === -1) {
                        floor.buildingName = feature.metadata.building;
                        floor.floorName = feature.metadata.floor;
                        floor.sensorObjectId.push(deviceDescript.objectId);
                        groupPerFloor.grouping.push(floor);
                        console.log("floor selected: -1", floor);

                    } else {
                        groupPerFloor.grouping[index].sensorObjectId.push(deviceDescript.objectId);
                        console.log("floor selected else ", floor);

                    }
                }
            }
        }
    }
    return groupPerFloor;
    function compareFloor(buildingGrouping, location) {
        let value = -1;
        buildingGrouping.forEach((group, index) => {
            console.log(group.floorName, index);
            if (group.floorName === location.metadata.floor && group.buildingName === location.metadata.building) {
                value = index;
                return value;
            }
        });
        return value;
    }
}
// Grouping available Things based on location: grouping per room
export function groupPerRoom(serviceObjectId, featureOfInterest, deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerRoom = {
        name: "groupingPerRoom",
        objectId : uuid.v4(),
        status: "not_processed",
        featureOfInterest: featureOfInterest,
        parentObject: serviceObjectId,
        objectType: modelTypes.OBJECT_TYPE_GROUPING,
        coreType: "CoatyObject",
        grouping: [],
    };
    for (const deviceDescript of deviceDescription) {
        for (const feature of features) {
            if (feature.parentObjectId === deviceDescript.thing.objectId) {
                const room = {buildingName: "", floorName: "", roomName: "", sensorObjectId: []};
                if (groupPerRoom.grouping.length === 0) {
                    room.buildingName = feature.metadata.building;
                    room.floorName = feature.metadata.floor;
                    room.roomName = feature.metadata.room;
                    room.sensorObjectId.push(deviceDescript.objectId);
                    groupPerRoom.grouping.push(room);
                } else {
                    const index = compareRoom(groupPerRoom.grouping, feature.metadata.room);
                    if (index === -1) {
                        room.buildingName = feature.metadata.building;
                        room.floorName = feature.metadata.floor;
                        room.roomName = feature.metadata.room;
                        room.sensorObjectId.push(deviceDescript.objectId);
                        groupPerRoom.grouping.push(room);
                    } else {
                        if (groupPerRoom.grouping[index].buildingName === feature.metadata.building
                            && groupPerRoom.grouping[index].floorName === feature.metadata.floor) {
                            groupPerRoom.grouping[index].sensorObjectId.push(deviceDescript.objectId);
                            } else {
                                room.buildingName = feature.metadata.building;
                                room.floorName = feature.metadata.floor;
                                room.roomName = feature.metadata.room;
                                room.sensorObjectId.push(deviceDescript.objectId);
                                groupPerRoom.grouping.push(room);
                            }
                        }
                    }
                }
            }
        }
    return groupPerRoom;
    function compareRoom(roomGrouping, location) {
        let value = -1;
        roomGrouping.forEach((group, index) => {
            if (group.roomName === location) {
                value = index;
            }
        });
        return value;
    }
}
// Grouping available Things based on location: when grouping is not possible
export function groupingNotPossible(serviceObjectId, featureOfInterst) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupNotPossible = {
        name: "groupingNotPossible",
        objectId : uuid.v4(),
        status: "not_processed",
        featureOfInterest: featureOfInterst,
        parentObject: serviceObjectId,
        objectType: modelTypes.OBJECT_TYPE_GROUPING,
        coreType: "CoatyObject",
        grouping: [],
    };
    return groupNotPossible;
}
// Grouping available Things based on location: grouping per device
export function groupingPerDevice(serviceObjectId, featureOfInterest, deviceDescription) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerDevice = {
        name: "groupingPerDevice",
        objectId : uuid.v4(),
        status: "not_processed",
        featureOfInterest: featureOfInterest,
        parentObject: serviceObjectId,
        objectType: modelTypes.OBJECT_TYPE_GROUPING,
        coreType: "CoatyObject",
        grouping: [],
    };
    let device = {deviceName: "", sensorObjectId: []};
    for (const deviceDescript of deviceDescription) {
        console.log("sensors", deviceDescript.objectId );
        device.deviceName = deviceDescript.name;
        device.sensorObjectId.push(deviceDescript.objectId);
        groupPerDevice.grouping.push(device);
        device = {deviceName: "", sensorObjectId: []};
    }

    return groupPerDevice;
}
