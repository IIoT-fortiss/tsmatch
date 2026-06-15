import { DatabaseOptions } from "@coaty/core";
export declare class Db {
    static readonly COLLECTION_SENSOR = "sensor";
    static readonly COLLECTION_SERIVICE = "service";
    static readonly COLLECTION_THING = "thing";
    static readonly COLLECTION_FEATURE = "feature";
    static readonly COLLECTION_GROUPING = "grouping";
    static readonly COLLECTION_REQUEST = "request";
    private static readonly DB_HOST;
    private static readonly DB_PORT;
    private static readonly DB_NAME;
    private static readonly DB_USERNAME;
    private static readonly DB_PASSWORD;
    private static readonly DB_ADMIN_USERNAME;
    private static readonly DB_ADMIN_PASSWORD;
    static getConnectionString(): string;
    static getAdminConnectionString(): string;
    static initDatabaseAdapters(): void;
    static initDatabase(options: DatabaseOptions, clearData?: boolean): Promise<any>;
}
