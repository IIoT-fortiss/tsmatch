/*! Copyright (c) 2018 Siemens AG. Licensed under the MIT License. */

import {Components, Configuration, Container} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";
import {SensorThingsTypes, Thing} from "@coaty/core/sensor-things";

import {agentInfo} from "./agent.info";
import {CO2SensorController} from "./sensors/CO2SensorController";
import {SoundSensorController} from "./sensors/SoundSensorController";
import {TemperatureSensorController} from "./sensors/TemperatureSensorController";

// define broker URL
NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL}`);

if (!process.env.BROKER_URL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

NodeUtils.handleProcessTermination();

export const thing: Thing = {
    name: "Name of the thing",
    objectId: "33f7a75e-9df0-4e24-985a-301a90b17fbc",
    objectType: SensorThingsTypes.OBJECT_TYPE_THING,
    coreType: "CoatyObject",
    description: "A device that can measure the temperature, humidity, air quality and sound intensity,",
};

const configuration: Configuration = {
    common: {
        agentInfo,
        agentIdentity: {name: "Sensors thing agent"},
    },
    communication: {
        brokerUrl: process.env.BROKER_URL,
        // mqttClientOptions : {
        //     username: "iiotlabadmin",
        //     password: "iiotlabadmin",
        // },
        namespace: "coaty.demonstrator2",
        shouldAutoStart: true,
    },
    controllers: {
        TemperatureSensorController: {
            monitoringInterval: 5000, // send metrics every 5 seconds
        },
        CO2SensorController: {
            monitoringInterval: 5000, // send metrics every 5 seconds
        },
        SoundSensorController: {
            monitoringInterval: 5000, // send metrics every 5 seconds
        },
    },
};
const components: Components = {
    controllers: {
        TemperatureSensorController,
        CO2SensorController,
        SoundSensorController,
    },
};

// Create the Coaty container with the specified components and autostart
// the communication manager.
const container = Container.resolve(components, configuration);

// Log broker connection state changes (online/offline) to the console.
NodeUtils.logCommunicationState(container);



