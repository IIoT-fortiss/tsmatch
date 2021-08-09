import {DbAdapterFactory, DbContext} from "@coaty/core/db";
import {Neo4jAdapter} from "../Neo4jAdapter";
import {DatabaseOptions, ObjectCacheController} from "@coaty/core";
import {ServiceTaskRequest} from "../models";

export class BaseRepository extends ObjectCacheController<ServiceTaskRequest> {
    public dbContext;

    static registerDBAdapter() {
        DbAdapterFactory.registerAdapter("Neo4jAdapter", Neo4jAdapter);
    }

    static initializeDatabase(options: DatabaseOptions) {
        const dbContext = new DbContext(options["neo4j"]);
        return dbContext.callExtension("initDatabase", options["neo4j"]);
    }
}
