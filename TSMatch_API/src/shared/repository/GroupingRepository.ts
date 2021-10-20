import {DbContext} from "@coaty/core/db";

export class GroupingRepository {
    public static getNonProcessedGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {isProcessed: false})<-[rel:USED_BY]-(s:Sensor) return r,s,rel`);
    }

    public static getAllGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY]-(s:Sensor) return r,s,rel`);
    }

    public static getNotSentSuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false, isProcessed: true})<-[rel:USED_BY]-(s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]
            ->(room:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,room,f,b`);
    }

    public static getNotSentUnsuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false, isProcessed: true})
            where not (r)<-[:USED_BY]-(:Sensor)
            return r`);
    }

    public static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {objectId: $requestObjectId})
            set r.responseSent=true`, {
                requestObjectId: requestObjectId
            });
    }
}
