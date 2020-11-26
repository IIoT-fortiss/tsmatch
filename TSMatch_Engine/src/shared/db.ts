/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * DB configuration
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { DatabaseOptions } from "@coaty/core";
import { DbAdapterFactory, DbContext } from "@coaty/core/db";
import { PostgresAdapter } from "@coaty/core/db/adapter-postgres";

export class Db {

    public static readonly COLLECTION_SENSOR = "sensor";
    public static readonly COLLECTION_SERIVICE = "service";
    public static readonly COLLECTION_THING = "thing";
    public static readonly COLLECTION_FEATURE = "feature";
    public static readonly COLLECTION_GROUPING = "grouping";
    public static readonly COLLECTION_REQUEST = "request";

    private static readonly USER_NAME = "test_user";
    private static readonly USER_PWD = "test_user_pwd";
    // private static readonly USER_NAME = "postgres";
    // private static readonly USER_PWD = "postgres";
    private static readonly DB_NAME = "test_db";

    public static getConnectionString() {
        // return `postgres://${Db.USER_NAME}:${Db.USER_PWD}@localhost/${Db.DB_NAME}`;
        // return `postgres://${Db.USER_NAME}:${Db.USER_PWD}@10.200.4.129/${Db.DB_NAME}`;
        // return `postgres://${Db.USER_NAME}:${Db.USER_PWD}@192.168.178.23/${Db.DB_NAME}`;
        return `postgres://${Db.USER_NAME}:${Db.USER_PWD}@192.168.178.40/${Db.DB_NAME}`;
    }

    public static getAdminConnectionString() {
        // Connect as admin user (postgres) with password (postgres) to admin database (postgres).
        return `postgres://postgres:postgres@192.168.178.40/postgres`;
        // return `postgres://postgres:postgres@localhost/postgres`;
        // return `postgres://postgres:tsmatch@10.200.4.129/postgres`;
        // return `postgres://postgres:postgres@192.168.178.23/postgres`;
    }

    public static initDatabaseAdapters() {
        DbAdapterFactory.registerAdapter("PostgresAdapter", PostgresAdapter);
    }

    /**
     * Set up the Postgres database by creating a database user and a database
     * with two collections for logs and tasks.
     *
     * @param options Database options
     * @param clearData if true, clear all collection data from previous runs
     */
    public static initDatabase(options: DatabaseOptions, clearData: boolean = false): Promise<any> {
        // tslint:disable-next-line: no-string-literal
        const dbcAdmin = new DbContext(options["admindb"]);

        return dbcAdmin.callExtension("initDatabase",
            // tslint:disable-next-line: no-string-literal
            options["db"],
            // tslint:disable-next-line: max-line-length
            [Db.COLLECTION_SENSOR, Db.COLLECTION_FEATURE, Db.COLLECTION_THING, Db.COLLECTION_SERIVICE, Db.COLLECTION_GROUPING, Db.COLLECTION_REQUEST], clearData);
    }
}
