/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * specifies the shared models used by the coaty container: the service request and the observation results
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { CoatyObject, Task } from "@coaty/core";

export const modelTypes = {
    OBJECT_TYPE_SERVICE_DESCRIPTION: "coaty.sensorthings.ServiceDescription",
    OBJECT_TYPE_DATABASE_CHANGE: "coaty.DatabaseChange",
    OBJECT_TYPE_OBSERVATION_RESULTS: "coaty.sensorthings.Observationresults",
    OBJECT_TYPE_GROUPING: "coaty.SensorGrouping",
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
    domain: string;
    domainDetail: string;
    monitoringAspect: string;
    monitoringAspectDetail: string;
}

export enum ServieTaskRequestPriority {
    Low,
    Medium,
    High,
    Critical,
}

export interface ObservationResults extends CoatyObject {
    grouping: any;
    results: number;
    timestamp: number;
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
