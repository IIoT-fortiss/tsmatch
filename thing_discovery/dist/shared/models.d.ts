import { CoatyObject, Task } from "@coaty/core";
export declare const modelTypes: {
    OBJECT_TYPE_SERVICE_DESCRIPTION: string;
    OBJECT_TYPE_DATABASE_CHANGE: string;
    OBJECT_TYPE_OBSERVATION_RESULTS: string;
    OBJECT_TYPE_GROUPING: string;
};
export interface ServiceTaskRequest extends Task {
    urgency: ServieTaskRequestPriority;
    FeatureOfInterest: any;
    unitOfMeasurement: any;
    threshold: any;
    Location: any;
    MQTTtopic: any;
    domain: string;
    domainDetail: string;
    monitoringAspect: string;
    monitoringAspectDetail: string;
}
export declare enum ServieTaskRequestPriority {
    Low = 0,
    Medium = 1,
    High = 2,
    Critical = 3
}
export interface ObservationResults extends CoatyObject {
    grouping: any;
    results: number;
    timestamp: number;
}
export interface DatabaseChange extends CoatyObject {
    hasLogChanged?: boolean;
    hasTaskChanged?: boolean;
}
