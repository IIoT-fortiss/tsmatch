import { DbContext } from "@coaty/core/db";
export declare class ThingRepository {
    static getIoTThingByObjectId(dbContext: DbContext, objectId: string): Promise<any>;
    static getSensorByParentObjectId(dbContext: DbContext, parentObjectId: string): Promise<any>;
    static deleteSensorByObjectId(dbContext: DbContext, objectId: string): Promise<any>;
    static deleteThingByObjectId(dbContext: DbContext, objectId: string): Promise<any>;
    static getAllSensors(dbContext: DbContext): Promise<any>;
    static getSensorsByAp(dbContext: DbContext, ontologyNodes: any): Promise<any>;
}
