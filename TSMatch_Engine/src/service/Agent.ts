/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * creates coaty container for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {Components, Configuration, Container, CoreTypes, mergeConfigurations, Runtime, User} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";

import {serviceConfig} from "../shared/config";

import {agentInfo} from "./agent.info";
import {FeatureOfInterestController} from "./FeatureOfInterestController";
import {SensorController} from "./SensorController";
import {TaskController} from "./TaskController";
import {APITaskController} from "./APITaskController";
import {APISensorController} from "./APISensorController";
import {BaseRepository} from "../shared/repository/BaseRepository";
import {RawController} from "./RawController";
import {serviceConfigRaw} from "../shared/configRaw";


const components: Components = {
    controllers: {
        TaskController,
        SensorController,
        FeatureOfInterestController,
        APITaskController,
        APISensorController
    },
};

const componentsRaw: Components = {
    controllers: {
        RawController,
    },
};
const configurationRaw: Configuration = mergeConfigurations(
    serviceConfigRaw(),
    {
        controllers: {
            RawController: {
                requestGenerationInterval: 10000,
            },
        },
    });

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
                    name: "IoT App",
                    names: {
                        givenName: "IIoT group",
                        familyName: "IoT Lab",
                    },
                } as User,
            },
        },
        controllers: {
            FeatureOfInterestController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
            },
            TaskController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
            },
            SensorController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
            },
            APITaskController: {
                requestGenerationInterval: 10000,
            },
            APISensorController: {
                requestGenerationInterval: 10000,
            },
        },
    });


NodeUtils.handleProcessTermination();

// Register database adapters before resolving a Coaty container so that
// controllers can create database contexts on initialization.

BaseRepository.registerDBAdapter()

// First, initialize the database
BaseRepository.initializeDatabase(configuration.databases)
    .then(() => {
        // Then, create the Coaty container with the specified components and
        // autostart the communication manager.
        const container = Container.resolve(components, configuration);

        // Log broker connection state changes (online/offline) to the console.
        NodeUtils.logCommunicationState(container);
        const containerRaw = Container.resolve(componentsRaw, configurationRaw);
        NodeUtils.logCommunicationState(containerRaw);

        const rawController = containerRaw.getController<RawController>("RawController");
        const taskController = container.getController<APITaskController>("APITaskController");
        const sensorController = container.getController<APISensorController>("APISensorController");

        // register tsmatch api tasks
        taskController.registerRaw(rawController.rawObservable);
        taskController.unsubscribeRequestRaw(rawController.deleteRequestObservable);
        sensorController.GetAllSensorsRaw(rawController.AllDiscoveredSensors);
        rawController.registerResponse(taskController.responseObservable);
        rawController.registerResults(taskController.resultsObservable);
        rawController.registerSensorDiscovery(sensorController.sensorDiscoveryObservable);
        rawController.registerSensorDeadvertize(sensorController.sensorDeadvertisedObservable);
        rawController.registerAllSensorDiscovery(sensorController.allSensorDiscoveryObservable);
    })
    .catch(error => NodeUtils.logError(error, "Failed to initialize database."));
