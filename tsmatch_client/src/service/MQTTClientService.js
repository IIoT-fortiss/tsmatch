/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Comprehensive MQTT broker interactions for React Native using Paho
 */

import init from 'react_native_mqtt';
import Paho from 'paho-mqtt';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from '../constant/constants';
import store from '../config/store';
import DeviceService from './DeviceService';
import AspectService from './AspectService';
import ThresholdNotificationService from './ThresholdNotificationService';

// Initialize Paho MQTT storage
init({
  size: 10000,
  storageBackend: AsyncStorage,
  defaultExpires: 1000 * 3600 * 24,
  enableCache: true,
  sync: {},
});

const defaultConnectOptions = {
  reconnect: false,
  cleanSession: true,
  mqttVersion: 3,
  keepAliveInterval: 60,
  timeout: 60,
};

const clientState = {
  isConnecting: false,
  isDisconnecting: false,
  connectionAttempts: 0,
  maxConnectionAttempts: 5,
  reconnectTimer: null,
};

export default class MQTTClientService {
  static mqtt = null;
  static QOS = 2;
  static RETAIN = false;

  /**
   * Establish connection to MQTT broker
   */
  static connect() {
    // Only attempt connection if valid configuration exists
    if (!Constants.constants.BROKER_URL || !Constants.constants.BROKER_PORT) {
      console.log('MQTT connection skipped - no valid broker configuration');
      return false;
    }

    if (clientState.isConnecting) {
      console.log('MQTT connection already in progress');
      return;
    }
    clientState.isConnecting = true;

    // Sync constants from Redux store
    const reduxConstants = store.getState().constants.constantsObject;
    if (reduxConstants) {
      const current = Constants.constants;
      let updated = false;
      Object.keys(reduxConstants).forEach(key => {
        if (reduxConstants[key] !== current[key]) {
          updated = true;
        }
      });
      if (updated) Constants.updateConstants(reduxConstants);
    }

    const host = Constants.constants.BROKER_URL;
    const port = parseInt(Constants.constants.BROKER_PORT, 10);
    console.log('Connecting to MQTT broker at', host, port);
    if (!host || isNaN(port)) {
      console.error('Invalid MQTT broker URL or port');
      clientState.isConnecting = false;
      return;
    }

    // Reuse existing client if already connected
    if (this.mqtt && this.mqtt.isConnected) {
      try {
        if (this.mqtt.isConnected()) {
          console.log('Reusing existing MQTT connection');
          this.resubscribeToAllTopics();
          clientState.isConnecting = false;
          clientState.connectionAttempts = 0;
          return;
        }
      } catch {} // fall through to reconnect
    }

    // Clean up old client
    if (this.mqtt) {
      try {
        if (typeof this.mqtt.isConnected === 'function' && this.mqtt.isConnected()) {
          console.log('Disconnecting previous MQTT client');
          this.mqtt.disconnect();
        }
      } catch (e) {
        console.warn('Error disconnecting previous client:', e.message);
      }
      this.mqtt = null;
    }

    // Generate unique client ID
    const clientID = 'mqtt_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 7);

    try {
      // Use Paho.Client from paho-mqtt
      this.mqtt = new Paho.Client(host, port, clientID);
      this.mqtt.onConnectionLost = MQTTClientService.onConnectionLost;
      this.mqtt.onMessageArrived = MQTTClientService.onMessageArrived;

      this.mqtt.connect({
        ...defaultConnectOptions,
        userName: Constants.constants.BROKER_USERNAME,
        password: Constants.constants.BROKER_PASSWORD,
        onSuccess: MQTTClientService.onConnect,
        onFailure: MQTTClientService.onConnectionLost,
      });
      console.log('MQTT connect initiated with ID', clientID);
    } catch (err) {
      console.error('Could not create MQTT client:', err);
      clientState.isConnecting = false;
    }
  }

  /**
   * Subscribe to a single MQTT topic
   */
  static subscribeChannel(topic) {
    if (!this.mqtt || !this.mqtt.isConnected()) return;
    console.log('Subscribing to topic:', topic);
    this.mqtt.subscribe(topic, { qos: this.QOS });
  }

  /**
   * Unsubscribe from a single MQTT topic
   */
  static unsubscribeChannel(topic) {
    if (!this.mqtt || !this.mqtt.isConnected()) return;
    console.log('Unsubscribing from topic:', topic);
    this.mqtt.unsubscribe(topic);
  }

  /**
   * Publish a message to a topic
   */
  static send(topic, payload) {
    if (!topic) {
      console.error('Cannot send: topic undefined');
      return false;
    }
    if (payload == null) {
      console.error('Cannot send: payload undefined');
      return false;
    }
    if (!this.mqtt || !this.mqtt.isConnected()) {
      console.error('Cannot send: MQTT client not connected');
      return false;
    }

    try {
      // Use Paho.Message
      const message = new Paho.Message(typeof payload === 'string' ? payload : JSON.stringify(payload));
      message.destinationName = topic;
      message.qos = this.QOS;
      message.retained = this.RETAIN;
      this.mqtt.send(message);
      console.log('Published to', topic, '<--', message.payloadString);
      return true;
    } catch (e) {
      console.error('Error publishing message:', e);
      return false;
    }
  }

  /**
   * Cleanly disconnect from the broker
   */
  static close() {
    if (clientState.reconnectTimer) {
      clearTimeout(clientState.reconnectTimer);
      clientState.reconnectTimer = null;
    }
    if (clientState.isDisconnecting) return;
    clientState.isDisconnecting = true;
    if (this.mqtt && typeof this.mqtt.isConnected === 'function' && this.mqtt.isConnected()) {
      this.mqtt.disconnect();
      console.log('MQTT client disconnected');
    }
    this.mqtt = null;
    clientState.isDisconnecting = false;
    clientState.connectionAttempts = 0;
    console.log('MQTT connection closed');
  }

  /**
   * Subscribe to all application topics and broadcast discovery
   */
  static resubscribeToAllTopics() {
    if (!this.mqtt || !this.mqtt.isConnected()) return;
    console.log('Resubscribing to all MQTT topics');
    const topicKeys = [
      'DISCOVERY_TOPIC', 'DEADVERTISE_TOPIC', 'RESPONSE_TOPIC', 'OBSERVATION_TOPIC',
      'DISCOVERY_ALL_RESPONSE_TOPIC', 'OBSERVATION_REQUEST_TOPIC',
      'DELETE_REQUEST_TOPIC', 'DELETE_RESPONSE_TOPIC',
    ];
    topicKeys.forEach(key => {
      const t = Constants.constants[key];
      if (t) this.subscribeChannel(t);
    });
    // Send global discovery if configured
    if (Constants.constants.DISCOVERY_ALL_TOPIC) {
      this.send(Constants.constants.DISCOVERY_ALL_TOPIC, '{}');
    }
  }

  /**
   * MQTT connection established
   */
  static onConnect() {
    clientState.isConnecting = false;
    clientState.connectionAttempts = 0;
    console.log('MQTT connection established');
    MQTTClientService.resubscribeToAllTopics();
    store.dispatch({ type: 'BROKER_CONNECTED' });
  }

  /**
   * MQTT connection lost or failed to connect
   */
  static onConnectionLost(response) {
    console.warn('MQTT connection lost:', response);
    
    // Handle socket errors specifically (error code 7)
    if (response && response.errorCode === 7) {
      console.log('Socket error detected - attempting recovery');
      
      // Force immediate cleanup of existing client
      try {
        if (MQTTClientService.mqtt) {
          MQTTClientService.mqtt = null;
        }
      } catch (e) {
        console.warn('Error cleaning up MQTT client:', e);
      }
      
      // Use shorter reconnect time for socket errors
      if (clientState.reconnectTimer) clearTimeout(clientState.reconnectTimer);
      
      const socketErrorBackoff = Math.min(5000 * Math.pow(1.2, clientState.connectionAttempts), 30000);
      console.log(`Socket error - reconnecting in ${socketErrorBackoff/1000}s (attempt ${clientState.connectionAttempts + 1})`);
      
      clientState.reconnectTimer = setTimeout(() => {
        clientState.isConnecting = false; // Reset connecting flag
        MQTTClientService.connect();
      }, socketErrorBackoff);
      
      clientState.isConnecting = false;
      clientState.connectionAttempts += 1;
      return;
    }
    
    // Standard connection loss handling
    if (clientState.reconnectTimer) clearTimeout(clientState.reconnectTimer);
    clientState.connectionAttempts += 1;

    if (clientState.connectionAttempts > clientState.maxConnectionAttempts) {
      console.error('Max reconnection attempts reached');
      clientState.isConnecting = false;
      clientState.connectionAttempts = 0;
      return;
    }

    const backoff = Math.min(10000 * Math.pow(1.5, clientState.connectionAttempts - 1), 60000);
    console.log(`Reconnecting in ${backoff/1000}s (attempt ${clientState.connectionAttempts})`);
    clientState.reconnectTimer = setTimeout(() => {
      if (!clientState.isConnecting) MQTTClientService.connect();
    }, backoff);
    clientState.isConnecting = false;
  }

  /**
   * Handle incoming MQTT messages
   */
  static onMessageArrived(message) {
    let payload;
    try {
      payload = JSON.parse(message.payloadString);
    } catch (e) {
      console.error('Failed to parse MQTT message payload:', e);
      return;
    }
    const topic = message.destinationName;

    switch (topic) {
      case Constants.constants.DISCOVERY_TOPIC:
      case Constants.constants.DISCOVERY_ALL_RESPONSE_TOPIC:
        DeviceService.storeDevice(payload);
        break;

      case Constants.constants.DEADVERTISE_TOPIC:
        // Remove device and related observations/responses
        store.getState().device.deviceList.forEach(device => {
          if (device.objectId === payload.objectId || device.parentObjectId === payload.objectId) {
            console.log('Removing deadvertised device:', device.objectId);
            store.dispatch({ type: 'REMOVE_DEVICE', device });
            store.dispatch({ type: 'REMOVE_DEVICE_OBSERVATIONS', deviceId: device.objectId });
            // Clean up responses
            store.getState().response.responseList.forEach(resp => {
              Object.keys(resp.grouping).forEach(reqId => {
                Object.keys(resp.grouping[reqId]).forEach(aggId => {
                  resp.grouping[reqId][aggId] = resp.grouping[reqId][aggId]
                    .filter(id => id !== device.objectId);
                  if (resp.grouping[reqId][aggId].length === 0) delete resp.grouping[reqId][aggId];
                });
                if (Object.keys(resp.grouping[reqId]).length === 0) delete resp.grouping[reqId];
              });
              if (Object.keys(resp.grouping).length === 0) {
                store.dispatch({ type: 'REMOVE_RESPONSE', response: resp });
              }
            });
          }
        });
        break;

      case Constants.constants.RESPONSE_TOPIC:
        AspectService.storeResponse(payload, store.getState().request.requestList);
        break;

      case Constants.constants.OBSERVATION_TOPIC:
        const requests = store.getState().request.requestList;
        if (!requests.some(r => r.uuid === payload.requestId)) return;
        payload.results = Math.round(payload.results * 100) / 100;
        store.dispatch({ type: 'ADD_OBSERVATION', observation: payload });
        
        // Find the matching request 
        const matchingRequest = requests.find(r => r.uuid === payload.requestId);
        if (matchingRequest) {
          // Check threshold using the new service
          ThresholdNotificationService.checkThreshold(payload, matchingRequest);
        }
        break;

      case Constants.constants.OBSERVATION_REQUEST_TOPIC:
        if (!payload.isExternal) {
          payload.isExternal = true;
          store.dispatch({ type: 'ADD_REQUEST', request: payload });
        }
        break;

      case Constants.constants.DELETE_REQUEST_TOPIC:
      case Constants.constants.DELETE_RESPONSE_TOPIC:
        // Handle delete topics as needed
        console.log('Delete topic message:', topic, payload);
        break;

      default:
        console.log('Unhandled MQTT topic:', topic, payload);
    }
  }
}
