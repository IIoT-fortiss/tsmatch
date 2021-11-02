/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * Constant parameters of the app
 */

import store from "../config/store";

/**
 * Store app-wide constants and constants-related operations
 */
export default class Constants {
    // default constants
    static constants = {
        BROKER_URL: "192.168.0.103",
        BROKER_PORT: 9001,
        BROKER_USERNAME: "iiotlabadmin",
        BROKER_PASSWORD: "iiotlabadmin",
        DISCOVERY_TOPIC: "INNOVINT/DISCOVERY/NDATA/TSMATCH_INNOVINT_1",
        DEADVERTISE_TOPIC: "INNOVINT/DEADVERTIZE/NDATA/TSMATCH_INNOVINT_1",
        OBSERVATION_REQUEST_TOPIC: "INNOVINT/HAMBURG_FACTORY1/REQUEST",
        RESPONSE_TOPIC: "INNOVINT/RESPONSE/NDATA/TSMATCH_INNOVINT_1",
        DELETE_REQUEST_TOPIC: "INNOVINT/HAMBURG_FACTORY1/DELETE_REQUEST",
        OBSERVATION_TOPIC: "INNOVINT/OBSERVATION/NDATA/TSMATCH_INNOVINT_1",
        DISCOVERY_ALL_TOPIC: "INNOVINT/HAMBURG_FACTORY1/REQUEST_DISCOVERY_ALL",
        DISCOVERY_ALL_RESPONSE_TOPIC: "INNOVINT/DISCOVERY_ALL/NDATA/TSMATCH_INNOVINT_1",
        CREATOR_ID: "FORTISS_IIOTLAB_MOBILE_APP",
        version: "1.1.0"
    };

    /**
     * Update constants with the given new values
     * @param newConstants
     */
    static updateConstants(newConstants) {
        Object.keys(newConstants).map((constant) => {
            if (constant !== "version"){
                this.constants[constant] = newConstants[constant];
            }
        });

        store.dispatch({type: "UPDATE_CONSTANTS", constants: this.constants})
    }
}
