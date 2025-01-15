/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * DB operations related with sensor-service request grouping
 */

import {DbContext} from "@coaty/core/db";

/**
 * DB operations related with the sensor and service request groupings
 */
export class GroupingRepository {
    /**
     * Get service requests that are not yet processed by the tsmatch engine
     * @param dbContext
     */
    public static getNonProcessedGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {isProcessed: false})<-[rel:USED_BY]-(s:Sensor) return r,s,rel`);
    }

    /**
     * Get all sensor service request groupings
     * @param dbContext
     */
    public static getAllGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY]-(s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]->
            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address`);
    }

    /**
     * Get all the groupings that are processed by the tsmatch engine but a response isn't sent to the user for that grouping
     * @param dbContext
     */
    public static getNotSentSuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false, isProcessed: true})<-[rel:USED_BY]-(s:Sensor)<-[:ATTACHED_TO]-(t:Thing)-[:AT_LOCATION]
            ->(room:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,room,f,b`);
    }

    /**
     * Get all the unsuccessful groupings that are not yet sent to the user
     * @param dbContext
     */
    public static getNotSentUnsuccessfulGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {responseSent: false, isProcessed: true})
            where not (r)<-[:USED_BY]-(:Sensor)
            return r`);
    }

    /**
     * Mark a given grouping as sent to the user
     * @param dbContext
     * @param requestObjectId
     */
    public static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {objectId: $requestObjectId})
            set r.responseSent=true`, {
                requestObjectId: requestObjectId
            });
    }
}
