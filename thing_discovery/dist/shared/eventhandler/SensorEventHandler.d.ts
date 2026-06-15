import { DbContext } from "@coaty/core/db";
export declare class SensorEventHandler {
    static working: boolean;
    static queue: any[];
    static sensorAddedEventHandler(communicationManager: any, eventId: any, dbContext: DbContext, sensor: any): void;
    static iterateSensorQueue(communicationManager: any, eventId: any, dbContext: DbContext): void;
    static sensorDeletedEventHandler(communicationManager: any, eventId: any, dbContext: DbContext, sensor: any): void;
}
