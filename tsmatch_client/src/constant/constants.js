/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Central class for app-wide constant definitions and runtime configuration updates.
 */

import store from "../config/store";

export default class Constants {
  static updateConstants(newConstants) {
    if (!newConstants) return;
    Object.keys(newConstants).forEach((key) => {
      if (key !== "version") {
        this.constants[key] = newConstants[key];
      }
    });
    console.log("Constants updated:", this.constants);
    store.dispatch({ type: "UPDATE_CONSTANTS", constants: this.constants });
  }

  static switchToIIoTLab() {
    const iiotLabConfig = {
      BROKER_URL: "10.0.32.39",
      BROKER_PORT: "9001",
      BROKER_USERNAME: "tsmatchdemouser",
      BROKER_PASSWORD: "tsmatchdemouser",
    };
    this.updateConstants(iiotLabConfig);
  }
}

Constants.constants = {
  BROKER_URL: "",
  BROKER_PORT: "",
  BROKER_USERNAME: "",
  BROKER_PASSWORD: "",
  DISCOVERY_TOPIC: "fortiss-org.TSMATCH.NDATA.DISCOVERY",
  DEADVERTISE_TOPIC: "fortiss-org.TSMATCH.NDATA.DEADVERTIZE",
  OBSERVATION_REQUEST_TOPIC: "fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST",
  RESPONSE_TOPIC: "fortiss-org.TSMATCH.NDATA.SERVICE_RESPONSE",
  DELETE_REQUEST_TOPIC: "fortiss-org.TSMATCH.NDATA.DELETE_SERVICE_REQUEST",
  OBSERVATION_TOPIC: "fortiss-org.TSMATCH.NDATA.OBSERVATION",
  RAW_OBSERVATION_TOPIC: "fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION",
  DISCOVERY_ALL_TOPIC: "fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL",
  DISCOVERY_ALL_RESPONSE_TOPIC: "fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL",
  CREATOR_ID: "FORTISS_IIOTLAB_MOBILE_APP",
  version: "6.0.0",
};

// This topic is already set up in your MQTTClientService
const observationTopic = Constants.constants.OBSERVATION_TOPIC; // "fortiss-org.TSMATCH.NDATA.OBSERVATION"
