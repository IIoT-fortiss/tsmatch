import { DatabaseOptions } from "@coaty/core";
import { DbAdapterFactory, DbContext } from "@coaty/core/db";
import { PostgresAdapter } from "@coaty/core/db/adapter-postgres";

export class Db {

    public static readonly COLLECTION_SENSOR = "sensor";
    public static readonly COLLECTION_SERVICE = "service";
    public static readonly COLLECTION_THING = "thing";
    public static readonly COLLECTION_FEATURE = "feature";
    public static readonly COLLECTION_GROUPING = "grouping";
    public static readonly COLLECTION_REQUEST = "request";

    private static readonly USER_NAME = "test_user";
    private static readonly USER_PWD = "test_user_pwd";
    private static readonly ADMIN_USER_NAME = "postgres";
    private static readonly ADMIN_USER_PWD = "postgres";
    private static readonly DB_NAME = "test_db";

    public static getConnectionString() {
        return `postgres://${this.USER_NAME}:${this.USER_PWD}@localhost/${this.DB_NAME}`;
    }

    public static getAdminConnectionString() {
        // Connect as admin user (postgres) with password (postgres) to admin database (postgres).
        return `postgres://${this.ADMIN_USER_NAME}:${this.ADMIN_USER_PWD}@localhost/${this.DB_NAME}`;
        // return `postgres://postgres:tsmatch@10.200.4.129/postgres`;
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
        const dbcAdmin = new DbContext(options["admindb"]);

        return dbcAdmin.callExtension("initDatabase",
            options["db"],
            [Db.COLLECTION_SENSOR, Db.COLLECTION_FEATURE, Db.COLLECTION_THING,
                Db.COLLECTION_SERVICE, Db.COLLECTION_GROUPING, Db.COLLECTION_REQUEST], clearData);
    }
}
