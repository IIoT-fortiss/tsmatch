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
import {BaseRepository} from "../shared/repository/BaseRepository";
import {MDNSAgent} from "./MDNSAgent";


const components: Components = {
    controllers: {
        FeatureOfInterestController,
        SensorController: SensorController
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
            FeatureOfInterestController: {
                shouldAdvertiseSnapshots: false,
                shouldPersistLocalSnapshots: true,
                shouldPersistObservedSnapshots: false,
                shouldReplyToQueries: true,
            },
            SensorController: {
                requestGenerationInterval: 10000,
            },
        },
    });


NodeUtils.handleProcessTermination();

const discoveryMode = (process.env.DISCOVERY_MODE || "coaty").toLowerCase();

if (discoveryMode === "mdns") {
    // ── mDNS mode ────────────────────────────────────────────────────────────
    // Skip the Coaty stack entirely. MDNSAgent advertises services via mDNS,
    // subscribes to tsdiscovery/td/+ for WoT TDs, and writes directly to Neo4j.
    NodeUtils.logInfo("DISCOVERY_MODE=mdns — starting MDNSAgent (Coaty stack disabled)");
    const agent = new MDNSAgent();
    agent.start();
    process.on("SIGTERM", () => { agent.stop(); process.exit(0); });
    process.on("SIGINT",  () => { agent.stop(); process.exit(0); });
} else {
    // ── Coaty mode (default) ─────────────────────────────────────────────────
    NodeUtils.logInfo("DISCOVERY_MODE=coaty — starting Coaty agent");

    // Register database adapters before resolving a Coaty container so that
    // controllers can create database contexts on initialization.
    BaseRepository.registerDBAdapter();

    // First, initialize the database
    BaseRepository.initializeDatabase(configuration.databases)
        .then(() => {
            // Then, create the Coaty container with the specified components and
            // autostart the communication manager.
            const container = Container.resolve(components, configuration);

            // Log broker connection state changes (online/offline) to the console.
            NodeUtils.logCommunicationState(container);
        })
        .catch(error => NodeUtils.logError(error, "Failed to initialize database."));
}
