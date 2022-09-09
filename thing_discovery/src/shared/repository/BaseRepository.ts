/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Includes common graphdb operations
 */

import {DbAdapterFactory, DbContext} from "@coaty/core/db";
import {Neo4jAdapter} from "../Neo4jAdapter";
import {DatabaseOptions, ObjectCacheController} from "@coaty/core";
import {ServiceTaskRequest} from "../models";

/**
 * Common db operations
 */
export class BaseRepository extends ObjectCacheController<ServiceTaskRequest> {
    public dbContext;

    /**
     * register the neo4j db adapter to coaty
     */
    static registerDBAdapter() {
        DbAdapterFactory.registerAdapter("Neo4jAdapter", Neo4jAdapter);
    }

    /**
     * Initialize the neo4j db
     * @param options
     */
    static initializeDatabase(options: DatabaseOptions) {
        const dbContext = new DbContext(options["neo4j"]);
        return dbContext.callExtension("initDatabase", options["neo4j"]);
    }
}
