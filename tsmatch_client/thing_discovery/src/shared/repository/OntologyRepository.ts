/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Db operations related with the sensor ontology
 */

import {DbContext} from "@coaty/core/db";

/**
 * Db operations related with the sensor ontology
 */
export class OntologyRepository {
    /**
     * Get the array of similar words for a given node list
     * @param ontologyNodeList
     * @param dbContext
     */
    public static getListOfSynonyms(ontologyNodeList, dbContext: DbContext): Promise<any> {
        return dbContext.callExtension("runQuery",
            `match (s:Ontology) where any(item in $ontologyNodeList where item = s.name)
            return s.name, s.synonyms`, {
                ontologyNodeList: ontologyNodeList
            });
    }

    public static getAggregationPoints(dbContext: DbContext) {
        return dbContext.callExtension("runQuery",
            "match (o:Ontology {aggregationPoint: True}) return o"
        )
    }
}
