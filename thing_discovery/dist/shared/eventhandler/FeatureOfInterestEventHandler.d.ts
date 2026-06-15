import { DbContext } from "@coaty/core/db";
export declare class FeatureOfInterestEventHandler {
    static working: boolean;
    static queue: any[];
    static featureOfInterestAddedHandler(dbContext: DbContext, featureOfInterest: {}): void;
    static iterateLocationQueue(dbContext: DbContext): void;
    static matchSensorsToRooms(dbContext: DbContext, featureOfInterest: {}, attempt?: number): void;
}
