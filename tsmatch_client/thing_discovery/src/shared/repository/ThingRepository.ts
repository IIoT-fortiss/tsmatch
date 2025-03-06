/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * DB operations related with IoT things
 */

import {DbContext} from "@coaty/core/db";

/**
 * DB operations related with IoT things
 */
export class ThingRepository {
    public static getIoTThingByObjectId(dbContext: DbContext, objectId: string) {
        return dbContext.callExtension("runQuery",
            `match (t:Thing {objectId: $objectId}) return t`, {
                objectId: objectId
            });
    }

    public static getSensorByParentObjectId(dbContext: DbContext, parentObjectId: string) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor {parentObjectId: $parentObjectId}) return s`, {
                parentObjectId: parentObjectId
            });
    }

    public static deleteSensorByObjectId(dbContext: DbContext, objectId: string) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor {objectId: $objectId}) detach delete s`, {
                objectId: objectId
            })
    }

    public static deleteThingByObjectId(dbContext: DbContext, objectId: string) {
        return dbContext.callExtension("runQuery",
            `match (t:Thing {objectId: $objectId})-[r]->(:Room),
                (t2:Thing {objectId: $objectId}) delete r,t,t2`, {
                objectId: objectId
            });
    }

    public static getAllSensors(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            `match (s:Sensor) return s`);
    }

    public static getSensorsByAp(dbContext: DbContext, ontologyNodes) {
        let query = ""
        let variables = {}

        for (let i = 0; i < ontologyNodes.length; i++) {
            query += "match (s:Sensor)-[r]-(o:Ontology) where o.name = $variable" + i.toString()
            if (i != (ontologyNodes.length - 1)) {
                query += " with s ";
            } else {
                query += " return s";
            }
            variables["variable" + i.toString()] = ontologyNodes[i]
        }

        return dbContext.callExtension("runQuery", query, variables);
    }
}
