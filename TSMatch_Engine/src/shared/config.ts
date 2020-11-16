/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * config file of the coaty conatiner for the TSMatch Engine
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { AgentInfo, Configuration } from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";

import { Db } from "./db";

NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL}`);

if (!process.env.BROKER_URL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

/**
 * Gets common Configuration object for Hello World service and monitor
 * components.
 *
 * @param agentInfo the component's agent info
 */
export function serviceConfig(agentInfo: AgentInfo, agentName: string): Configuration {
    return {
        common: {
            agentInfo,
            agentIdentity: { name: agentName },
        },
        communication: {
            brokerUrl: process.env.BROKER_URL,
            mqttClientOptions : {
                username: process.env.BROKER_USERNAME,
                password: process.env.BROKER_PASSWORD,
            },
            namespace: "coaty.demonstartor2",
            shouldAutoStart: true,
        },
        databases: {
            db: {
                adapter: "PostgresAdapter",
                connectionString: Db.getConnectionString(),
            },
            admindb: {
                adapter: "PostgresAdapter",
                connectionString: Db.getAdminConnectionString(),
            },
        },
    };
}
