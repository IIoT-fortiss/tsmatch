import { DbContext } from "@coaty/core/db";
export declare class OntologyRepository {
    static getListOfSynonyms(ontologyNodeList: any, dbContext: DbContext): Promise<any>;
    static getAggregationPoints(dbContext: DbContext): Promise<any>;
}
