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
            `match (r:Request {isProcessed: false})<-[rel:USED_BY]-(s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->
            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address`);
    }

    /**
     * Get all sensor service request groupings
     * @param dbContext
     */
    public static getAllGroupings(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (r:Request)<-[rel:USED_BY]-(s:Sensor)<-[:HAD_MEMBER]-(t:Thing)-[:AT_LOCATION]->
            (r2:Room)-[:AT_LOCATION]->(f:Floor)-[:AT_LOCATION]->(b:Building) return r,s,rel,r2.name,f.name,b.name,b.address`);
    }

    /**
     * Mark a given request as processed by the tsmatch engine
     * @param dbContext
     * @param requestObjectId
     * @param sensorObjectId
     */
    public static markRequestAsProcessed(dbContext: DbContext, requestObjectId: string, sensorObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {objectId: $requestObjectId, isProcessed: true})<-[rel:USED_BY]-(s:Sensor {objectId: $sensorObjectId}) return r,s,rel`, {
                requestObjectId: requestObjectId,
                sensorObjectId: sensorObjectId
            });
    }

    /**
     * Mark a given grouping as sent to the user
     * @param dbContext
     * @param requestObjectId
     */
    public static markGroupingAsResponseSent(dbContext: DbContext, requestObjectId: string, sensorObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (r:Request {objectId: $requestObjectId, responseSent: false})<-[rel:USED_BY]-(s:Sensor {objectId: $sensorObjectId})
            set r.responseSent=true`, {
                requestObjectId: requestObjectId,
                sensorObjectId: sensorObjectId
            });
    }
}
