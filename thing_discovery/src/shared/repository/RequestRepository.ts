/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * DB operations related service requests
 */

import {DbContext} from "@coaty/core/db";

/**
 * Service request related service requests
 */
export class RequestRepository {

    /**
     * Insert a given request to the db
     * @param dbContext
     * @param request
     */
    static insertRequest(dbContext: DbContext, request: {}) {
        // mark the request as not processed yet
        request["responseSent"] = false;
        request["isProcessed"] = false;
        return dbContext.callExtension("runQuery",
            `create (r:Request)
            set r=$request`, {
                request: request
            }
        );
    }

    /**
     * Delete a request by ID and also the relations(edges) of it
     * @param dbContext
     * @param requestId
     */
    static deleteRequest(dbContext: DbContext, requestId) {
        return dbContext.callExtension("runQuery",
            `match (t)-[rel]-(r:Request {objectId: $objectId})
            delete rel,r`, {
                objectId: requestId
            });
    }

    /**
     * get a list of requests
     * @param dbContext
     */
    static getAllRequests(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request) return (r)`);
    }
}
