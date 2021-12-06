/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.1
 * the config file for the coaty conatiner specifies the broker URL and initializes the DB
 * Uses coatyio Siemens AG. Licensed under the MIT License
 */

import { AgentInfo, Configuration} from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";


NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL}`);

if (!process.env.BROKER_URL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

/**
 * Gets common Configuration object for TSMatch App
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
            namespace: "coaty.demonstrator2",
            shouldAutoStart: true,
        },
        databases: {
            neo4j: {
                adapter: "Neo4jAdapter",
                connectionString: `bolt://${process.env.NEO4J_HOST}:${process.env.NEO4J_PORT}`,
                connectionOptions: {
                    NEO4J_USERNAME: process.env.NEO4J_USERNAME,
                    NEO4J_PASSWORD: process.env.NEO4J_PASSWORD,
                    NEO4J_DATABASE: process.env.NEO4J_DATABASE,
                }
            }
        },
    };
}
