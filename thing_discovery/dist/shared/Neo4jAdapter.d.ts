import { DbAdapterBase } from "@coaty/core/db";
import { DbConnectionInfo } from "@coaty/core";
export declare class Neo4jAdapter extends DbAdapterBase {
    static _driver: any;
    connectionInfo: DbConnectionInfo;
    constructor(connectionInfo: DbConnectionInfo);
    initDatabase(dbInfo: DbConnectionInfo): Promise<void>;
    createConstraints(): Promise<void>;
    createIndexes(): Promise<void>;
    createDatabase(dbName: any): Promise<boolean>;
    createUser(dbUser: any, dbPassword: any): Promise<any>;
    runQuery(query: any, parameters: any): Promise<any>;
}
