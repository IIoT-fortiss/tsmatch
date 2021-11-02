/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Db operations related with the sensor taxonomy
 */

import {DbContext} from "@coaty/core/db";

/**
 * Db operations related with the sensor taxonomy
 */
export class TaxonomyRepository {
    /**
     * Get the array of similar words for a given node list
     * @param taxonomyNodeList
     * @param dbContext
     */
    public static getListOfSynonyms(taxonomyNodeList, dbContext: DbContext): Promise<any> {
        return dbContext.callExtension("runQuery",
            `match (s:Taxonomy) where any(item in $taxonomyNodeList where item = s.name)
            return s.name, s.synonyms`, {
                taxonomyNodeList: taxonomyNodeList
            });
    }
}
