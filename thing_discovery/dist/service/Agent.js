"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
var core_1 = require("@coaty/core");
var runtime_node_1 = require("@coaty/core/runtime-node");
var config_1 = require("../shared/config");
var agent_info_1 = require("./agent.info");
var FeatureOfInterestController_1 = require("./FeatureOfInterestController");
var SensorController_1 = require("./SensorController");
var BaseRepository_1 = require("../shared/repository/BaseRepository");
var MDNSAgent_1 = require("./MDNSAgent");
var components = {
    controllers: {
        FeatureOfInterestController: FeatureOfInterestController_1.FeatureOfInterestController,
        SensorController: SensorController_1.SensorController
    },
};
var configuration = core_1.mergeConfigurations(config_1.serviceConfig(agent_info_1.agentInfo, "Service"), {
    common: {
        extra: {
            serviceUser: {
                objectId: core_1.Runtime.newUuid(),
                objectType: core_1.CoreTypes.OBJECT_TYPE_USER,
                coreType: "User",
                name: "IoT App",
                names: {
                    givenName: "IIoT group",
                    familyName: "IoT Lab",
                },
            },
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
runtime_node_1.NodeUtils.handleProcessTermination();
var discoveryMode = (process.env.DISCOVERY_MODE || "coaty").toLowerCase();
if (discoveryMode === "mdns") {
    runtime_node_1.NodeUtils.logInfo("DISCOVERY_MODE=mdns — starting MDNSAgent (Coaty stack disabled)");
    var agent_1 = new MDNSAgent_1.MDNSAgent();
    agent_1.start();
    process.on("SIGTERM", function () { agent_1.stop(); process.exit(0); });
    process.on("SIGINT", function () { agent_1.stop(); process.exit(0); });
}
else {
    runtime_node_1.NodeUtils.logInfo("DISCOVERY_MODE=coaty — starting Coaty agent");
    BaseRepository_1.BaseRepository.registerDBAdapter();
    BaseRepository_1.BaseRepository.initializeDatabase(configuration.databases)
        .then(function () {
        var container = core_1.Container.resolve(components, configuration);
        runtime_node_1.NodeUtils.logCommunicationState(container);
    })
        .catch(function (error) { return runtime_node_1.NodeUtils.logError(error, "Failed to initialize database."); });
}

//# sourceMappingURL=Agent.js.map
