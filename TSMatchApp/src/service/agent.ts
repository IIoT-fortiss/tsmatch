/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import {Components, Configuration, Container, CoreTypes, mergeConfigurations, Runtime, User} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import * as prompts from "prompts";
import {serviceConfig} from "../shared/config";

import {Db} from "../shared/db";
import {agentInfo} from "./agent.info";
import {TaskController} from "./task-controller";

prompts([
    {
        type: "text",
        name: "FeatureOfInterest",
        message: "What feature you want to monitor?",
        initial: "e.g. I want to monitor the temperature values",
    },
    {
        type: "multiselect",
        name: "Location",
        message: "How would you like to group the feature you want to monitor?",
        choices: [
            {
                title: "Per device",
                value: "Per-device",
            },
            {
                title: "Per room",
                value: "Per-room",
            },
            {
                title: "Per floor",
                value: "Per-floor",
            },
            {
                title: "Per building",
                value: "Per-building",
            },
        ],
        max: 1,
    },
    {
        type: "number",
        name: "Threshold",
        message: "What threshold you would like to set for the selected feature?",
    },
]).then(answers => {
    const components: Components = {
        controllers: {
            TaskController,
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
                        name: "IoT App",
                        names: {
                            givenName: "IIoT group",
                            familyName: "IoT Lab",
                        },
                    } as User,
                },
            },
            controllers: {
                TaskController: {
                    answers: {
                        FeatureOfInterest: answers.FeatureOfInterest,
                        Threshold: answers.Threshold,
                        Location: answers.Location,
                    },
                    requestGenerationInterval: 10000,
                },
            },
        });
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
});
