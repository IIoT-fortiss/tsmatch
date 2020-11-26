/**
 * Copyright (C) 2020 fortiss GmbH
 * @author Nisrine Bnouhanna – {@link "bnouhanna@fortiss.org"}
 * @version 1.0
 * the config file for the coaty conatiner specifies the broker URL and initializes the DB
 * Uses coatyio Siemens AG. Licensed under the MIT License 
 */

import { Configuration} from "@coaty/core";
import { NodeUtils } from "@coaty/core/runtime-node";
// import * as fs from "fs";
// const brokerURL = "mqtts://dataspine.efpf.linksmart.eu:8883";
// const brokerURL = "mqtt://broker.hivemq.com:1883";
// import * as path from "path";
NodeUtils.logInfo(`BROKER_URL=${process.env.BROKER_URL_EXTERNAL}`);
// const CERT = fs.readFileSync(path.resolve("./src/shared/cacert-2020-07-22.pem"));

if (!process.env.BROKER_URL_EXTERNAL) {
    NodeUtils.logError(new Error("Missing Broker URL"), "Environment variable BROKER_URL not specified.");
    process.exit(1);
}

/**
 * Gets common Configuration object for TSMatch App
 *
 * @param agentInfo the component's agent info
 */
export function serviceConfigRaw(): Configuration {
    return {
        communication: {
            brokerUrl: process.env.BROKER_URL_EXTERNAL,
            mqttClientOptions : {
                username: process.env.BROKER_USERNAME_EXTERNAL,
                password: process.env.BROKER_PASSWORD_EXTERNAL,
                // username: "for:bnouhanna@fortiss.org",
                // password: "ARFiKh71xR5nTSQSPMnSS9BB",
                // rejectUnauthorized: false,
                // cert: CERT,
                // protocol: "mqtts",
            },
            shouldAutoStart: true,
        },
    };
}
