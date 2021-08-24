import {DbContext} from "@coaty/core/db";

export class GroupingRepository {
    public static getNonProcessedGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY {isProcessed: false}]-(s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->
            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address`);
    }

    public static getAllGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY]-(s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->
            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address`);
    }

    public static markRequestAsProcessed(dbContext: DbContext, requestObjectId: string, sensorObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY {isProcessed: true}]-(s:Sensor) return r,s,rel`, {
                requestObjectId: requestObjectId,
                sensorObjectId: sensorObjectId
            });
    }

    public static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string, sensorObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false})<-[rel:USED_BY]-(s:Sensor)
            set rel.isProcessed=true`, {
                requestObjectId: requestObjectId,
                sensorObjectId: sensorObjectId
            });
    }
}
