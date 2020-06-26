/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import { Components, Configuration, Container, CoreTypes, mergeConfigurations, Runtime, User } from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";

import { serviceConfig } from "../shared/config";
import { Db } from "../shared/db";

import { agentInfo } from "./agent.info";
import { FeatureOfInterestController } from "./FeatureOfInterest-controller";
// import { MatchingController } from "./matching-controller";
import { SensorController } from "./sensor-things";
// import { SensorThingsController } from "./sensor-things-controller";
// import { ThingSensorObservationObserverController } from "@coaty/core/sensor-things";
import { TaskController } from "./task-controller";




const components: Components = {
    controllers: {
        // SensorThingsController,
        TaskController,
        SensorController,
        FeatureOfInterestController,
        // MatchingController,
        // AgentLifecycleController,
        // LogController,
        // TaskController,
        // TaskSnapshotController,     // Extends HistorianController with logging side effects
    },
};

const configuration: Configuration = mergeConfigurations(
    serviceConfig(agentInfo, "Service"),
    {
        common: {
            extra: {
                // The service user that acts as creator for task requests.
                serviceUser: {
                    objectId: Runtime.newUuid(),
                    objectType: CoreTypes.OBJECT_TYPE_USER,
                    coreType: "User",
                    name: "Service User",
                    names: {
                        givenName: "",
                        familyName: "ServiceUser",
                    },
                } as User,
            },
        },
        controllers: {

            // Extends HistorianController with logging side effects
            FeatureOfInterestController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
                /*database: {
                    key: "db",
                    collection: "historian",
                },*/
            },
            TaskController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
                /*database: {
                    key: "db",
                    collection: "historian",
                },*/
            },
            SensorController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
            },
        },
    });


NodeUtils.handleProcessTermination();

// Register database adapters before resolving a Coaty container so that
// controllers can create database contexts on initialization.
Db.initDatabaseAdapters();

// First, initialize the database
Db.initDatabase(configuration.databases)
    .then(() => {
        // Then, create the Coaty container with the specified components and
        // autostart the communication manager.
        const container = Container.resolve(components, configuration);

        // Log broker connection state changes (online/offline) to the console.
        NodeUtils.logCommunicationState(container);
    })
    .catch(error => NodeUtils.logError(error, "Failed to initialize database."));

