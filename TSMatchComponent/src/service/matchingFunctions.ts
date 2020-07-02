import * as stringSimilarity from "string-similarity";



export function matchBasedOnStringSimilarity(serviceDescription, deviceDescription: any[]) {
        const results = [];
        let rate: number;
        for (const deviceDescript of deviceDescription) {
            rate = stringSimilarity.compareTwoStrings(serviceDescription.FeatureOfInterest[0], deviceDescript.observedProperty.name);
            if (rate > 0.8) {
                results.push(deviceDescript);
            }
        }
        return results;
}
export function groupPerBuilding(serviceObjectId,  deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerBuilding = {
        name: "groupingPerBuilding",
        objectId : uuid.v4(),
        status: "not_processed",
        parentObject: serviceObjectId,
        objectType: "coaty.examples.ServiceDescription.grouping",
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

export function groupPerFloor(serviceObjectId, deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerFloor = {
        name: "groupingPerFloor",
        objectId : uuid.v4(),
        status: "not_processed",
        parentObject: serviceObjectId,
        objectType: "coaty.examples.ServiceDescription.grouping",
        coreType: "CoatyObject",
        grouping: [],
    };
    for (const deviceDescript of deviceDescription) {
        // console.log(deviceDescript.name); 
        for (const feature of features) {
            if (feature.parentObjectId === deviceDescript.thing.objectId) {
                const floor = {buildingName: "", floorName: "", sensorObjectId: []};
                if (groupPerFloor.grouping.length === 0) {
                    console.log("groupPerFloor is empty");
                    floor.buildingName = feature.metadata.building;
                    floor.floorName = feature.metadata.floor;
                    floor.sensorObjectId.push(deviceDescript.objectId);
                    groupPerFloor.grouping.push(floor);
                } else {
                    const index = compareFloor(groupPerFloor.grouping, feature);
                    if (index === -1) {
                        console.log("New floor because floor name is new");
                        floor.buildingName = feature.metadata.building;
                        floor.floorName = feature.metadata.floor;
                        floor.sensorObjectId.push(deviceDescript.objectId);
                        groupPerFloor.grouping.push(floor);

                    } else {
                        groupPerFloor.grouping[index].sensorObjectId.push(deviceDescript.objectId);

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

export function groupPerRoom(serviceObjectId, deviceDescription, features) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupPerRoom = {
        name: "groupingPerRoom",
        objectId : uuid.v4(),
        status: "not_processed",
        parentObject: serviceObjectId,
        objectType: "coaty.examples.ServiceDescription.grouping",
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

export function groupingNotPossible(serviceObjectId) {
    const uuid = require("uuid");
    // tslint:disable-next-line: no-shadowed-variable
    const groupNotPossible = {
        name: "groupingNotPossible",
        objectId : uuid.v4(),
        status: "not_processed",
        parentObject: serviceObjectId,
        objectType: "coaty.examples.ServiceDescription.grouping",
        coreType: "CoatyObject",
        grouping: [],
    };
    return groupNotPossible;
}

// export function groupPerLocation(serviceDescription, deviceDescription, features) {
//     let room: {
//         roonName: string;
//         floorName: string;
//         buildingName: string;
//         sensorObjectId: string[];
//     };
//     let floor: {
//         floorName: string;
//         buildingName: string;
//         sensorObjectId: string[];
//     };
//     let building: {
//         buildingName: string;
//         sensorObjectId: string[];
//     };
//     let groupPerFloor = [floor];
//     let groupPerBuilding = [building];
//     let groupPerRoom = [room];

//     for (const deviceDescript of deviceDescription) {
//         for (const feature of features) {
//             if (feature.parentObjectId === deviceDescript.thing.objectId) {
//                 switch (serviceDescription.Location) {
//                     case "Per-building": {
//                         let val = compareBuilding(building, feature.metadata.building);
//                         if (val === -1) {
//                             building.buildingName = feature.metadata.building;
//                             building.sensorObjectId = deviceDescript.objectId;
//                             groupPerBuilding.push(building);
//                         } else {
//                             groupPerBuilding[val].sensorObjectId =  deviceDescript.objectId;
//                         }
//                         building.buildingName = feature.metadata.building;
//                         building.sensorObjectId = deviceDescript.objectId;
//                         groupPerBuilding.push(building);

//                     }
//                 }
//             }
//         }
//     }
//     function compareBuilding(buildingGrouping, location) {
//         buildingGrouping.forEach((group, index: number) => {
//             if (group.buildingName === location) {
//                 return index;
//             } else {
//                 return -1;
//             }
//         });
//     }
//     return features;
// }
