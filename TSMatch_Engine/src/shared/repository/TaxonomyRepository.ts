import {DbContext} from "@coaty/core/db";

export class TaxonomyRepository {
    public static getListOfSynonyms(taxonomyNodeList, dbContext: DbContext): Promise<any> {
        return dbContext.callExtension("runQuery",
            `match (s:Taxonomy) where any(item in $taxonomyNodeList where item = s.name)
            return s.name, s.synonyms`, {
                taxonomyNodeList: taxonomyNodeList
            });
    }
}
