
import { CoatyObject, Task } from "@coaty/core";

export const modelTypes = {
    OBJECT_TYPE_HELLO_WORLD_TASK: "coaty.examples.sensorthings.Task",
    OBJECT_TYPE_HELLO_WORLD_SERVICE_DESCRIPTION: "coaty.examples.sensorthings.ServiceDescription",
    OBJECT_TYPE_DATABASE_CHANGE: "com.helloworld.DatabaseChange",
    OBJECT_TYPE_OBSERVATION_RESULTS: "com.helloworld.Observationresults",
};

/**
 * Represents a service request.
 */
export interface ServiceTaskRequest extends Task {

    urgency: ServieTaskRequestPriority;
    FeatureOfInterest: any;
    unitOfMeasurement: any;
    threshold: any;
    Location: any;
    MQTTtopic: any;
}

export enum ServieTaskRequestPriority {
    Low,
    Medium,
    High,
    Critical,
}

export interface DatabaseChange extends CoatyObject {

    /**
     * Indicates that a new log object has been written to the database (optional).
     * If not specified, the default value is false.
     */
    hasLogChanged?: boolean;

    /**
     * Indicates that a new task has written to the database (optional).
     * If not specified, the default value is false.
     */
    hasTaskChanged?: boolean;
}

export interface ObservationResults extends CoatyObject {
    grouping: any;
    results: number;
}
