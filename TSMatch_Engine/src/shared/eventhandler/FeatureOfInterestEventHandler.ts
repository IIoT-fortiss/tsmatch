import {DbContext} from "@coaty/core/db";

export class FeatureOfInterestEventHandler {
    static working;
    static queue = [];

    /**
     * Add given featureOfInterest object to the queue
     * Objects in the queue will be process by iterateLocationQueue method
     * @param dbContext
     * @param featureOfInterest
     */
    public static featureOfInterestAddedHandler(dbContext: DbContext, featureOfInterest: {}) {
        this.queue.push(featureOfInterest);
        if (!this.working) {
            this.iterateLocationQueue(dbContext);
        }
    }

    /**
     * Check if the location data in the queue exists in the db or not
     * Create new location nodes in case they not already exists
     * Then match existing sensors with the location nodes
     * @param dbContext
     */
    public static iterateLocationQueue(dbContext: DbContext) {
        this.working = true;
        let featureOfInterest = this.queue.pop();
        if (featureOfInterest && featureOfInterest["metadata"]) {
            // check if the building exists
            dbContext.callExtension("runQuery",
                `match (b:Building:Location {name: $buildingName, address: $buildingAddress}) return b`, {
                    buildingAddress: featureOfInterest["metadata"].building.address,
                    buildingName: featureOfInterest["metadata"].building.name
                }).then(result => {
                if (result && result.length > 0) {
                    // check if the floor exists
                    dbContext.callExtension("runQuery",
                        `match (f:Floor:Location {name: $floorName})-[:atLocation]->(b:Building:Location {name: $buildingName, address: $buildingAddress}) return f`, {
                            floorName: featureOfInterest["metadata"].floor,
                            buildingAddress: featureOfInterest["metadata"].building.address,
                            buildingName: featureOfInterest["metadata"].building.name
                        }).then(result => {
                        if (result && result.length > 0) {
                            // check if the room exits
                            dbContext.callExtension("runQuery",
                                `match (r:Room:Location {name: $roomName})-[:atLocation]->(f:Floor:Location {name: $floorName})
                                    -[:atLocation]->(b:Building:Location {name: $buildingName, address: $buildingAddress}) return r`, {
                                    floorName: featureOfInterest["metadata"].floor,
                                    buildingAddress: featureOfInterest["metadata"].building.address,
                                    buildingName: featureOfInterest["metadata"].building.name,
                                    roomName: featureOfInterest["metadata"].room
                                }).then(result => {
                                if (!(result && result.length > 0)) {
                                    // add thew new room
                                    dbContext.callExtension("runQuery",
                                        `match (b:Building:Location {name:$buildingName, address: $buildingAddress})<-[:atLocation]-
                                    (f:Floor:Location {name: $floorName})
                                    create (r:Room:Location {name: $roomName, prov:'Location'})-[:atLocation]->(f)`, {
                                            buildingAddress: featureOfInterest["metadata"].building.address,
                                            buildingName: featureOfInterest["metadata"].building.name,
                                            floorName: featureOfInterest["metadata"].floor,
                                            roomName: featureOfInterest["metadata"].room,
                                            featureOfInterestId: featureOfInterest["objectId"]
                                        }).then(result => {
                                        console.log("A new room added: ", featureOfInterest["metadata"]);
                                        FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                                    })
                                } else {
                                    FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                                }
                            })
                        } else {
                            // add the new floor and room
                            dbContext.callExtension("runQuery",
                                `match (b:Building:Location {name:$buildingName, address: $buildingAddress})
                            create (b)<-[:atLocation]-(f:Floor:Location {name: $floorName})
                            <-[:atLocation]-(r:Room:Location {name: $roomName})`, {
                                    buildingAddress: featureOfInterest["metadata"].building.address,
                                    buildingName: featureOfInterest["metadata"].building.name,
                                    floorName: featureOfInterest["metadata"].floor,
                                    roomName: featureOfInterest["metadata"].room,
                                    featureOfInterestId: featureOfInterest["objectId"]
                                }).then(result => {
                                console.log(`Floor and room inserted: `, featureOfInterest["metadata"]);
                                FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                            })
                        }
                    })
                } else {
                    // add all locations
                    dbContext.callExtension("runQuery",
                        `create (b:Building:Location {name:$buildingName, address: $buildingAddress})<-[:atLocation]-
                                    (f:Floor:Location {name: $floorName})<-[:atLocation]-
                                    (r:Room:Location {name: $roomName})`, {
                            buildingAddress: featureOfInterest["metadata"].building.address,
                            buildingName: featureOfInterest["metadata"].building.name,
                            floorName: featureOfInterest["metadata"].floor,
                            roomName: featureOfInterest["metadata"].room,
                            featureOfInterestId: featureOfInterest["objectId"]
                        }).then(result => {
                        console.log(`Location data inserted: `, featureOfInterest["metadata"]);
                        FeatureOfInterestEventHandler.matchSensorsToRooms(dbContext, featureOfInterest);
                    })
                }
            })
        } else {
            this.working = false;
        }
    }

    /**
     * Match sensors to their locations by creating relations on the graph database
     * @param dbContext
     * @param featureOfInterest
     */
    public static matchSensorsToRooms(dbContext: DbContext, featureOfInterest: {}) {
        dbContext.callExtension("runQuery",
            `match (t:Thing {objectId: $parentObjectId}), (r:Room:Location {name: $roomName})-[:atLocation]->
                (f:Floor:Location {name: $floorName})-[:atLocation]->(b:Building:Location {address: $buildingAddress})
                merge (t)-[:atLocation]->(r) return t,r`, {
                parentObjectId: featureOfInterest["parentObjectId"],
                roomName: featureOfInterest["metadata"].room,
                floorName: featureOfInterest["metadata"].floor,
                buildingAddress: featureOfInterest["metadata"].building.address
            }).then(result => {
            if (!(result && result.length > 0)) {
                setTimeout(FeatureOfInterestEventHandler.matchSensorsToRooms, 100, dbContext, featureOfInterest);
            } else {
                FeatureOfInterestEventHandler.iterateLocationQueue(dbContext);
            }
        });
    }
}
