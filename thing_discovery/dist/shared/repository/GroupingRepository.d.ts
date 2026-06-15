import { DbContext } from "@coaty/core/db";
export declare class GroupingRepository {
    static getNonProcessedGroupings(dbContext: DbContext): Promise<any>;
    static getAllGroupings(dbContext: DbContext): Promise<any>;
    static getNotSentSuccessfulGroupings(dbContext: DbContext): Promise<any>;
    static getNotSentUnsuccessfulGroupings(dbContext: DbContext): Promise<any>;
    static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string): Promise<any>;
}
