/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * create the coaty container for the IoT thing based on sensorThings controller
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import {Components, Configuration, Container} from "@coaty/core";
import {NodeUtils} from "@coaty/core/runtime-node";

import {SensorThingsController} from "../controller/sensor-things-controller";
import {agentInfo} from "./../agent.info";

// define broker URL
NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL}`);

if (!process.env.BROKER_URL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

NodeUtils.handleProcessTermination();

// coaty agent configuration
const configuration: Configuration = {
    common: {
        agentInfo,
        agentIdentity: {name: "Temperature Sensor"},
    },
    communication: {
        brokerUrl: process.env.BROKER_URL,
        mqttClientOptions : {
            username: process.env.BROKER_USERNAME,
            password: process.env.BROKER_PASSWORD,
        },
        namespace: "coaty.demonstrator2",
        shouldAutoStart: true,
    },
    controllers: {
        SensorThingsController: {
            monitoringInterval: 5000, // send metrics every 5 seconds
        },
    },
};
const components: Components = {
    controllers: {
        SensorThingsController,
    },
};

// Create the Coaty container with the specified components and autostart
// the communication manager.
const container = Container.resolve(components, configuration);

// Log broker connection state changes (online/offline) to the console.
NodeUtils.logCommunicationState(container);



