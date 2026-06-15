import { DbContext } from "@coaty/core/db";
export declare class RequestRepository {
    static insertRequest(dbContext: DbContext, request: {}): Promise<any>;
    static deleteRequest(dbContext: DbContext, requestId: any): Promise<any>;
    static getAllRequests(dbContext: DbContext): Promise<any>;
}
