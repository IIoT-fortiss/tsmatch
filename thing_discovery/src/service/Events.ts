/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – {@link "karabulut@fortiss.org"}
 * @version 1.1
 * Includes common coaty events
 */

import {DatabaseChange, modelTypes, ObservationResults} from "../shared/models";
import {AdvertiseEvent} from "@coaty/core";

/**
 * Common coaty events
 */
export class Events {
    // Publish an DB change of the newly created grouping
    public static _advertiseDatabaseChange(communicationManager, eventId) {
        const change: DatabaseChange = {
            name: "GROUPING_CHANGED",
            objectId: eventId,
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: true,
            hasTaskChanged: true,
        };
        communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }

    public static _advertiseGroupingOnRestart(communicationManager, eventId) {
        const change: DatabaseChange = {
            name: "GROUPING_CHANGED",
            objectId: eventId,
            objectType: modelTypes.OBJECT_TYPE_DATABASE_CHANGE,
            coreType: "CoatyObject",
            hasLogChanged: false,
            hasTaskChanged: false,
        };
        communicationManager.publishAdvertise(AdvertiseEvent.withObject(change));
    }

    // advertize observation values
    public static _advertiseAverageObsResults(communicationManager, eventId, grouping, observationResults, timestamp) {
        const obs: ObservationResults = {
            name: "observationResults",
            objectId: eventId,
            objectType: modelTypes.OBJECT_TYPE_OBSERVATION_RESULTS,
            coreType: "CoatyObject",
            grouping: grouping,
            results: observationResults,
            timestamp: timestamp,
        };

        communicationManager.publishAdvertise(AdvertiseEvent.withObject(obs));
    }
}
