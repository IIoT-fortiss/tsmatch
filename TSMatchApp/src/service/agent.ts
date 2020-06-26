/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import { Components, Configuration, Container, CoreTypes, mergeConfigurations, Runtime, User } from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";
import * as prompts from "prompts";
import { serviceConfig } from "../shared/config";

import { Db } from "../shared/db";
import { agentInfo } from "./agent.info";
import { TaskController } from "./task-controller";


prompts([
    {
        type: "multiselect",
        name: "FeatureOfInterest",
        message: "What feature you want to monitor?",
        choices: [
            {
                title: "Temperature",
                value: "Temperature",
            },
            {
                title: "Relative humidity",
                value: "Humidity",
            },
            {
                title: "CO2 level",
                value: "CO2 concentration",
            },
            {
                title: "Headcount",
                value: "Headcount",
            },
        ],
        max: 1,
    },
    {
        type: "multiselect",
        name: "unitOfMeasurement",
        message: "What unit of measurement you would like to use?",
        choices: [
            {
                title: "Celcius (°C)",
                value: "Celcius",
            },
            {
                title: "Fahrenheit (F)",
                value: "Fahrenheit",
            },
            {
                title: "Percentage (%)",
                value: "Percentage",
            },
            {
                title: "Parts Per Million (PPM)",
                value: "Parts_Per_Million",
            },
            {
                title: "Person",
                value: "Person",
            },
        ],
        max: 1,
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
                        givenName: "",
                        familyName: "IoT scenario",
                    },
                } as User,
            },
        },
        controllers: {
            TaskController: {
                answers: {
                    FeatureOfInterest: answers.FeatureOfInterest,
                    unitOfMeasurement: answers.unitOfMeasurement,
                    Threshold: answers.Threshold,
                    Location: answers.Location,
                },
                // Interval in milliseconds after which a new task request is generated
                 requestGenerationInterval: 10000,
            },

            // Extends HistorianController with logging side effects
            /*TaskSnapshotController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
                database: {
                    key: "db",
                    collection: "historian",
                },
            },*/
        },
    });
// const container = Container.resolve(components, configuration);

// NodeUtils.logCommunicationState(container);
// Register database adapters before resolving a Coaty container so that
// controllers can create database contexts on initialization.
// Db.initDatabaseAdapters();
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
