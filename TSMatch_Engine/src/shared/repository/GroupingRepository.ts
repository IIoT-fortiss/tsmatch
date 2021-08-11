import {DbContext} from "@coaty/core/db";

export class GroupingRepository {
    public static getNonProcessedGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY {isProcessed: false}]-(s:Sensor) return r,s,rel`);
    }
}
