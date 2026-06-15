"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.serviceConfig = void 0;
var runtime_node_1 = require("@coaty/core/runtime-node");
runtime_node_1.NodeUtils.logInfo("BROKER_URL=" + process.env.BROKER_URL);
if (!process.env.BROKER_URL) {
    runtime_node_1.NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}
if (!process.env.NEO4J_HOST) {
    runtime_node_1.NodeUtils.logError(new Error("Missing Database URL"), "Environment variable NEO4J_HOST not specified.");
    process.exit(1);
}
function serviceConfig(agentInfo, agentName) {
    return {
        common: {
            agentInfo: agentInfo,
            agentIdentity: { name: agentName },
        },
        communication: {
            brokerUrl: process.env.BROKER_URL,
            mqttClientOptions: {
                username: process.env.BROKER_USERNAME,
                password: process.env.BROKER_PASSWORD,
            },
            namespace: "coaty.demonstrator2",
            shouldAutoStart: true,
        },
        databases: {
            neo4j: {
                adapter: "Neo4jAdapter",
                connectionString: "bolt://" + process.env.NEO4J_HOST + ":" + process.env.NEO4J_PORT,
                connectionOptions: {
                    NEO4J_USERNAME: process.env.NEO4J_USERNAME,
                    NEO4J_PASSWORD: process.env.NEO4J_PASSWORD,
                    NEO4J_DATABASE: process.env.NEO4J_DATABASE,
                }
            }
        },
    };
}
exports.serviceConfig = serviceConfig;

//# sourceMappingURL=config.js.map
