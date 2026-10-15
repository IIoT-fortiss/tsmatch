/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Central class for app-wide constant definitions and runtime configuration updates.
 * Web port: uses ../store/index.js instead of ../config/store
 */

import store from '../store/index.js';

export default class Constants {
  static updateConstants(newConstants) {
    if (!newConstants) return;
    Object.keys(newConstants).forEach((key) => {
      if (key !== 'version') {
        this.constants[key] = newConstants[key];
      }
    });
    console.log('Constants updated:', this.constants);
    store.dispatch({ type: 'UPDATE_CONSTANTS', constants: { ...this.constants } });
  }

  static switchToIIoTLab() {
    const iiotLabConfig = {
      BROKER_URL: import.meta.env.VITE_IIOTLAB_BROKER_URL || '10.0.32.39',
      BROKER_PORT: '9001',
      BROKER_USERNAME: 'tsmatchdemouser',
      BROKER_PASSWORD: 'tsmatchdemouser',
    };
    this.updateConstants(iiotLabConfig);
  }

  static setDiscoveryMode(mode) {
    this.constants.DISCOVERY_MODE = mode === 'mdns' ? 'mdns' : 'coaty';
    store.dispatch({ type: 'UPDATE_CONSTANTS', constants: { ...this.constants } });
  }

  static switchToFITIoT() {
    const fitIoTConfig = {
      BROKER_URL: import.meta.env.VITE_FITIOT_BROKER_URL || '10.0.32.39',
      BROKER_PORT: '9001',
      BROKER_USERNAME: 'tsmatchdemouser',
      BROKER_PASSWORD: 'tsmatchdemouser',
    };
    this.updateConstants(fitIoTConfig);
  }
}

Constants.constants = {
  BROKER_URL: '',
  BROKER_PORT: '',
  BROKER_USERNAME: '',
  BROKER_PASSWORD: '',
  DISCOVERY_TOPIC: 'fortiss-org.TSMATCH.NDATA.DISCOVERY',
  DEADVERTISE_TOPIC: 'fortiss-org.TSMATCH.NDATA.DEADVERTIZE',
  OBSERVATION_REQUEST_TOPIC: 'fortiss-org.TSMATCH.NDATA.SERVICE_REQUEST',
  RESPONSE_TOPIC: 'fortiss-org.TSMATCH.NDATA.SERVICE_RESPONSE',
  DELETE_REQUEST_TOPIC: 'fortiss-org.TSMATCH.NDATA.DELETE_SERVICE_REQUEST',
  OBSERVATION_TOPIC: 'fortiss-org.TSMATCH.NDATA.OBSERVATION',
  RAW_OBSERVATION_TOPIC: 'fortiss-org.TSMATCH.NDATA.RAW_OBSERVATION',
  DISCOVERY_ALL_TOPIC: 'fortiss-org.TSMATCH.NDATA.REQUEST_DISCOVERY_ALL',
  DISCOVERY_ALL_RESPONSE_TOPIC: 'fortiss-org.TSMATCH.NDATA.RESPONSE_DISCOVERY_ALL',
  FITIOT_COMMAND_TOPIC: 'fortiss-org.TSMATCH.NDATA.FITIOT_COMMAND',
  FITIOT_STATUS_TOPIC: 'fortiss-org.TSMATCH.NDATA.FITIOT_STATUS',
  CREATOR_ID: 'FORTISS_IIOTLAB_WEB_DASHBOARD',
  DISCOVERY_MODE: 'coaty',
  COATY_NAMESPACE: 'coaty.demonstrator2',
  version: '6.0.0',
};
