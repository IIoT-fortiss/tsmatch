import {DbContext} from "@coaty/core/db";

export class GroupingRepository {
    public static getNonProcessedGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY {isProcessed: false}]-(s:Sensor) return r,s,rel`);
    }

    public static getAllGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY]-(s:Sensor) return r,s,rel`);
    }

    public static getNotSentSuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false})<-[rel:USED_BY]-(s:Sensor) return r,s,rel`);
    }

    public static getNotSentUnsuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false}) return r`);
    }

    public static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {objectId: $requestObjectId})
            set r.responseSent=true`, {
                requestObjectId: requestObjectId
            });
    }
}
