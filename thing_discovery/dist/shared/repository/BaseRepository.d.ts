import { DatabaseOptions, ObjectCacheController } from "@coaty/core";
import { ServiceTaskRequest } from "../models";
export declare class BaseRepository extends ObjectCacheController<ServiceTaskRequest> {
    dbContext: any;
    static registerDBAdapter(): void;
    static initializeDatabase(options: DatabaseOptions): Promise<any>;
}
