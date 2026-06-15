import { DbContext } from "@coaty/core/db";
export declare class LocationRepository {
    static getSensorsByBuilding(dbContext: DbContext): Promise<any>;
    static getSensorsByFloor(dbContext: DbContext): Promise<any>;
    static getSensorsByRoom(dbContext: DbContext): Promise<any>;
    static getSensorsByDevice(dbContext: DbContext): Promise<any>;
    static getFeatureOfInterest(dbContext: DbContext, thingObjectId: string): Promise<any>;
    static getAllLocationNodes(dbContext: DbContext): Promise<any>;
}
