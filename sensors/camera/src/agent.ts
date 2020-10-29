/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – bnouhanna@fortiss.org
 * @version 1.0
 * specify the controller for the IoT Thing coaty agent based on the sensorSource controller
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { Components, Configuration, Container } from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";

import { agentInfo } from "./agent.info";
import { SensorThingsController } from "./sensor-things-controller";

// define broker URL
NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL}`);

if (!process.env.BROKER_URL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

NodeUtils.handleProcessTermination();

const configuration: Configuration = {
        common: {
            agentInfo,
            agentIdentity: { name: "Sound Sensor Service" },
        },
        communication: {
            brokerUrl: process.env.BROKER_URL,
            // mqttClientOptions : {
            //     username: ${process.env.username},
            //     password: ${process.env.password},
            // },
            namespace: "coaty.demonstrator2",
            shouldAutoStart: true,
        },
        controllers: {
            SensorThingsController: {
                answers: {
                    metrics: "CO2 concentrations",
                    deviceName: "CO2 Device",
                    roomName: "Room004",
                },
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



