/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Simple MQTT client service for React Native using Paho
 */

import init from 'react_native_mqtt';
import Paho from 'paho-mqtt';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from '../constant/constants';
import store from '../config/store';
import DeviceService from './DeviceService';
import AspectService from './AspectService';
import ThresholdNotificationService from './ThresholdNotificationService';
import uuid from 'react-native-uuid';
import * as DataAggregationUtils from '../utils/DataAggregationUtils';

// Initialize Paho MQTT storage
init({
  size: 10000,
  storageBackend: AsyncStorage,
  defaultExpires: 1000 * 3600 * 24,
  enableCache: true,
  sync: {},
});

export default class MQTTClientService {
  // Add these properties to track observations
  static observationsByRequest = {};
  static observationLogTimer = null;
  
  static mqtt = null;
  static QOS = 2;
  static RETAIN = false;
  static reconnectTimer = null;
  static connectionTimer = null;

  // Add this to the MQTTClientService class - we'll use this to track user-created requests
  static userCreatedRequests = new Set();

  // Add these properties to the class
  static aggregationBuckets = {};
  static aggregationTimer = null;
  static AGGREGATION_INTERVAL = 10000; // 10 seconds

  /**
   * Connect to MQTT broker
   */
  static connect() {
    // If we already have a live client, bail—but first tell Redux we're connected
    if (this.mqtt && this.mqtt.isConnected()) {
      console.log('MQTTClientService: already connected, skipping new connect');
      store.dispatch({ type: 'BROKER_CONNECTED' });    // ← Added this line to update Redux
      return true;
    }

    // Clear any existing timers
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer);
      this.connectionTimer = null;
    }

    // Get broker details
    let host = Constants.constants.BROKER_URL;
    let port = parseInt(Constants.constants.BROKER_PORT, 10);
    
    if (!host || !port) {
      console.log('MQTT connection skipped - no valid broker configuration');
      return false;
    }

    try {
      // Create client ID similar to the old version that works
      let currentTime = +new Date();
      let clientID = currentTime + uuid.v1();
      clientID = clientID.slice(0, 23);
      
      // FIX: Use Paho.Client instead of Paho.MQTT.Client
      this.mqtt = new Paho.Client(host, port, clientID);
      
      // Set callbacks
      this.mqtt.onConnectionLost = this.onMQTTLost;
      this.mqtt.onMessageArrived = this.onMQTTMessageArrived;
      
      // Connect with options - USING PERSISTENT SESSION
      this.mqtt.connect({
        reconnect: true,      // Paho will handle reconnects automatically
        cleanSession: false,  // Keep subscriptions alive across reconnects
        mqttVersion: 3,
        keepAliveInterval: 60,
        timeout: 60,
        userName: Constants.constants.BROKER_USERNAME,
        password: Constants.constants.BROKER_PASSWORD,
        onSuccess: this.onMQTTSuccess,
        onFailure: this.onMQTTFailure
      });
      
      // Remove the premature subscription and message listener
      // They will be added in onMQTTSuccess
      
      // Start the observation logging when connecting
      this.startObservationLogging();
      
      // Start data aggregation
      this.startDataAggregation();
      
      return true;
    } catch (err) {
      console.error('Could not create MQTT client:', err);
      return false;
    }
  }
  
  /**
   * Successfully connected to broker
   */
  static onMQTTSuccess = () => {
    console.log('Connected to broker.');
    store.dispatch({ type: 'BROKER_CONNECTED' });
    
    // Subscribe to all topics immediately after connection
    this.subscribeChannel(Constants.constants.DISCOVERY_TOPIC);
    this.subscribeChannel(Constants.constants.DEADVERTISE_TOPIC);
    this.subscribeChannel(Constants.constants.RESPONSE_TOPIC);
    this.subscribeChannel(Constants.constants.OBSERVATION_TOPIC);
    this.subscribeChannel(Constants.constants.DISCOVERY_ALL_RESPONSE_TOPIC);
    this.subscribeChannel(Constants.constants.OBSERVATION_REQUEST_TOPIC);
    
    // Send discovery message immediately
    this.send(Constants.constants.DISCOVERY_ALL_TOPIC, '{}');
  };
  
  /**
   * Connection lost handler - simplified to rely on Paho's reconnect
   */
  static onMQTTLost = (res) => {
    console.log('MQTT lost:', res);
    store.dispatch({ type: 'BROKER_DISCONNECTED' });
    // Removed manual reconnect logic - let Paho handle it
  };

  /**
   * Failed while connecting to broker - simplified
   */
  static onMQTTFailure = (res) => {
    console.log('Connect failed:', res);
    store.dispatch({ type: 'BROKER_DISCONNECTED' });
    // Removed manual reconnect logic - let Paho handle it
  }
  
  /**
   * Subscribe to a channel
   */
  static subscribeChannel(channel = null) {
    console.log('Subscribe to channel:', channel);
    if (!this.mqtt || !this.mqtt.isConnected() || !channel) {
      return;
    }
    this.mqtt.subscribe(channel, { qos: this.QOS });
  }

  /**
   * Send message to topic
   */
  static send(channel = null, payload) {
    console.log("Publish data to channel:", channel, " <-- ", payload);
    
    // Track user-created requests
    if (channel === Constants.constants.OBSERVATION_REQUEST_TOPIC) {
      try {
        const payloadObj = typeof payload === 'string' ? JSON.parse(payload) : payload;
        if (payloadObj && payloadObj.uuid) {
          // Mark this as a user-created request
          this.userCreatedRequests.add(payloadObj.uuid);
          console.log("✓ Tracking your request:", payloadObj.uuid);
        }
      } catch (e) {
        console.error('Error parsing request payload:', e);
      }
    }

    // Fix: Better check for payload - consider empty objects valid
    if (!this.mqtt || !this.mqtt.isConnected() || !channel || payload === undefined || payload === null) {
      return false;
    }
    
    try {
      const message = new Paho.Message(typeof payload === 'string' ? payload : JSON.stringify(payload));
      message.destinationName = channel;
      message.qos = this.QOS;
      message.retained = this.RETAIN;
      this.mqtt.send(message);
      return true;
    } catch (e) {
      console.error('Error publishing message:', e);
      return false;
    }
  }

  /**
   * Close the connection
   */
  static close() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer);
      this.connectionTimer = null;
    }
    
    let wasConnected = false;
    
    if (this.mqtt) {
      try {
        if (this.mqtt.isConnected()) {
          wasConnected = true;
          this.mqtt.disconnect();
        }
      } catch (e) {
        console.log('Error disconnecting client:', e);
      }
    }
    
    // Fix: Log appropriate message based on previous state
    this.mqtt = null;
    console.log(wasConnected ? "MQTT Broker connection closed" : "MQTT client cleaned up");
    
    // Clean up the observation logging timer
    if (this.observationLogTimer) {
      clearInterval(this.observationLogTimer);
      this.observationLogTimer = null;
      this.observationsByRequest = {};
    }
    
    // Clean up the aggregation timer
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
      this.aggregationTimer = null;
      this.aggregationBuckets = {};
    }
    
    return true;
  }

  /**
   * Message received handler
   */
  static onMQTTMessageArrived = (message) => {
    let topic = message.destinationName;
    
    // Parse payload
    let payload;
    try {
      payload = JSON.parse(message.payloadString);
    } catch (e) {
      return; // Silent return for invalid payloads
    }

    // Handle OBSERVATION_TOPIC differently
    if (topic === Constants.constants.OBSERVATION_TOPIC) {
      // Process value once
      if (payload.value !== undefined) {
        payload.value = Math.round(payload.value * 100) / 100;
        payload.results = payload.value;
      }
      
      // Add timestamp if missing
      if (!payload.timestamp) {
        payload.timestamp = Date.now();
      }
      
      // Instead of dispatching to Redux immediately, collect for aggregation
      if (payload.requestId) {
        // Initialize bucket if needed
        if (!this.aggregationBuckets[payload.requestId]) {
          this.aggregationBuckets[payload.requestId] = [];
        }
        
        // Add to collection bucket
        this.aggregationBuckets[payload.requestId].push({...payload});
        
        // Limit bucket size to prevent memory issues (in case timer fails)
        if (this.aggregationBuckets[payload.requestId].length > 100) {
          this.aggregationBuckets[payload.requestId].shift();
        }
        
        // For detailed logging, just track the raw observations
        if (payload.requestId && this.userCreatedRequests.has(payload.requestId)) {
          if (!this.observationsByRequest[payload.requestId]) {
            this.observationsByRequest[payload.requestId] = [];
          }
          this.observationsByRequest[payload.requestId].push({...payload});
          
          // Limit to 100 observations for display purposes only
          if (this.observationsByRequest[payload.requestId].length > 100) {
            this.observationsByRequest[payload.requestId].shift();
          }
        }
      }
      
      return; // Skip normal processing for observations
    }
    
    // Only log non-observation messages, or log observation messages less frequently
    if (topic !== Constants.constants.OBSERVATION_TOPIC) {
      console.log("Received message on topic:", topic);
    } else {
      // Optional: For debugging, you might want to keep some limited observation logging
      if (!this._observationLogCounter) this._observationLogCounter = 0;
      this._observationLogCounter++;
      
      // Only log every 50th observation message
      if (this._observationLogCounter % 250 === 0) {
        console.log(`Received observation message (count: ${this._observationLogCounter})`);
      }
    }
    
    // Handle messages based on topic
    switch (topic) {
      case Constants.constants.DISCOVERY_TOPIC:
        console.log("Sensor discovered:", payload);
        DeviceService.storeDevice(payload);
        break;
        
      case Constants.constants.DISCOVERY_ALL_RESPONSE_TOPIC:
        console.log("Sensor discovered (all response):", payload);
        DeviceService.storeDevice(payload);
        break;
        
      case Constants.constants.DEADVERTISE_TOPIC:
        // Handle device removal
        store.getState().device.deviceList.forEach(device => {
          if (device.objectId === payload.objectId || 
              device.parentObjectId === payload.objectId) {
            console.log("Device de-advertised:", device.name, "-", device.objectId);
            store.dispatch({ type: 'REMOVE_DEVICE', device });
          }
        });
        break;
        
      case Constants.constants.RESPONSE_TOPIC:
        AspectService.storeResponse(payload, store.getState().request.requestList);
        break;
        
      case Constants.constants.OBSERVATION_TOPIC:
        // NOTE: The sensor readings are in the "value" property, not "results"
        // Make sure the value is properly passed along
        if (payload.value !== undefined) {
          // Round the value to 2 decimal places
          payload.value = Math.round(payload.value * 100) / 100;
          
          // Also set results for backward compatibility with existing code
          payload.results = payload.value;
        }
        
        // Directly add observation to Redux store
        store.dispatch({ 
          type: 'ADD_OBSERVATION', 
          observation: payload 
        });
        
        // Store the observation in our collection by requestId
        if (payload.requestId) {
          // Initialize the array if it doesn't exist
          if (!this.observationsByRequest[payload.requestId]) {
            this.observationsByRequest[payload.requestId] = [];
          }
          
          // Add the observation with timestamp if missing
          if (!payload.timestamp) {
            payload.timestamp = Date.now();
          }
          
          // Store in our collection
          this.observationsByRequest[payload.requestId].push({...payload});
          
          // Limit array size to prevent memory issues (keep last 1000)
          if (this.observationsByRequest[payload.requestId].length > 1000) {
            this.observationsByRequest[payload.requestId].shift();
          }
        }
        
        // Check threshold if available
        if (ThresholdNotificationService) {
          const request = store.getState().request.requestList.find(r => 
            r.uuid === payload.requestId
          );
          if (request) {
            ThresholdNotificationService.checkThreshold(payload, request);
          }
        }
        
        // Create a global counter to track when to log
        if (!this._detailedLogCounter) this._detailedLogCounter = 0;
        this._detailedLogCounter++;
        
        // Log full array every 10 seconds (approximately)
        if (this._detailedLogCounter % 50 === 0) {
          console.group('🔍 RAW MQTT DATA - ' + new Date().toLocaleTimeString());
          console.log('==================================================');
          console.log('Raw Observation Payload:');
          console.log(JSON.stringify(payload, null, 2));
          
          // Also log state
          const state = store.getState();
          const requestList = state.request.requestList;
          const matchingRequest = requestList.find(r => r.uuid === payload.requestId);
          
          console.log('Associated Request:');
          console.log(matchingRequest ? 
            JSON.stringify({
              uuid: matchingRequest.uuid,
              featureOfInterest: matchingRequest.featureOfInterest,
              location: matchingRequest.location
            }, null, 2) : 
            'No matching request found'
          );
          
          console.log('==================================================');
          console.groupEnd();
        }
        break;
        
      case Constants.constants.OBSERVATION_REQUEST_TOPIC:
        if (!payload.hasOwnProperty("isExternal")) {
          payload.isExternal = true;
          store.dispatch({ type: 'ADD_REQUEST', request: payload });
        }
        break;
    }
    
    // Only log raw MQTT data if it's from a user-created request
    if (topic === Constants.constants.OBSERVATION_TOPIC && payload.requestId && 
        this.userCreatedRequests.has(payload.requestId)) {
      console.group('🔍 YOUR SENSOR DATA - ' + new Date().toLocaleTimeString());
      console.log('==================================================');
      console.log('Raw Observation Payload:');
      console.log(JSON.stringify(payload, null, 2));
      
      console.log('==================================================');
      console.groupEnd();
    }
  }
  
  /**
   * Manually trigger discovery
   */
  static rediscoverSensors() {
    if (!this.mqtt || !this.mqtt.isConnected()) {
      this.connect();
      return;
    }
    
    console.log("Manually triggering sensor discovery");
    this.send(Constants.constants.DISCOVERY_ALL_TOPIC, "{}");
  }

  /**
   * Handle incoming MQTT message
   */
  static handleMessage(topic, message) {
    // Log the raw message before any processing
    if (topic === Constants.OBSERVATION_TOPIC) {
      console.log("📡 RAW MQTT MESSAGE:", {
        topic,
        messageType: typeof message,
        messageString: message.toString(),
        messageLength: message.length
      });
      
      // Try to parse as JSON if it's a string
      if (typeof message === 'string' || message instanceof Buffer) {
        try {
          const jsonMessage = JSON.parse(message.toString());
          console.log("📡 PARSED JSON:", jsonMessage);
        } catch (e) {
          console.log("📡 Not valid JSON:", e.message);
        }
      }
    }
    
    try {
      console.log(`MQTT raw message on topic ${topic}:`, message);
      
      // Try to parse the message as JSON
      let jsonMessage = null;
      try {
        jsonMessage = JSON.parse(message);
        console.log(`MQTT parsed JSON message on topic ${topic}:`, jsonMessage);
      } catch (e) {
        console.log(`MQTT message is not JSON on topic ${topic}:`, message);
      }
      
      // Log full message details for observation topics
      if (topic === Constants.OBSERVATION_TOPIC) {
        console.log("⚠️ OBSERVATION received - full details:", {
          raw: message,
          parsed: jsonMessage,
          timestamp: new Date().toISOString()
        });
      }
      
      // Inside the function that processes observation messages
      console.log("🔍 Raw MQTT observation:", {
        fullMessage: message,
        stringValue: typeof message === 'string' ? message : JSON.stringify(message),
        hasResults: message?.results !== undefined,
        resultsType: typeof message?.results,
        resultsValue: message?.results
      });
      
      // When parsing the message to extract results:
      // This should be somewhere in the code that processes the message before
      // passing it to your observation hooks
      const extractedResults = message?.results;
      console.log("🔍 Extracted results:", {
        value: extractedResults,
        type: typeof extractedResults,
        isValid: extractedResults !== undefined && extractedResults !== null
      });
      
      // Continue with existing handling code...
    } catch (err) {
      console.error("Error handling MQTT message:", err);
    }
  }
  
  /**
   * Start logging observations
   */
  static startObservationLogging() {
    // Clear any existing timer
    if (this.observationLogTimer) {
      clearInterval(this.observationLogTimer);
    }
    
    // Initialize the collection object
    this.observationsByRequest = {};
    
    // Set up the timer to log every 10 seconds
    this.observationLogTimer = setInterval(() => {
      const requestIds = Object.keys(this.observationsByRequest);
      
      // Get the list of user's own requests
      const userRequestIds = requestIds.filter(id => 
        // 1. Show if it's explicitly marked as user-created
        this.userCreatedRequests.has(id) || 
        // 2. Or if it has a matching request with a featureOfInterest in the store
        store.getState().request.requestList.some(r => 
          r.uuid === id && r.featureOfInterest
        )
      );

      if (userRequestIds.length > 0) {
        console.group('📊 YOUR SENSOR DATA - ' + new Date().toLocaleTimeString());
        console.log('==================================================');
        
        // Only show user's requests
        userRequestIds.forEach(requestId => {
          const observations = this.observationsByRequest[requestId];
          const request = store.getState().request.requestList.find(r => r.uuid === requestId);
          
          console.group(`YOUR REQUEST: ${requestId.substring(0, 8)}... - ${request?.featureOfInterest || 'Humidity'}`);
          console.log(`Total observations: ${observations.length}`);
          console.log('Latest value:', observations[observations.length - 1]?.value);
          console.log('All values:', observations.map(o => o.value));
          
          // Include timestamps in readable format
          console.log('Timestamps:', observations.map(o => 
            new Date(o.timestamp || Date.now()).toLocaleTimeString()
          ).slice(-10)); // Only show last 10 timestamps to reduce clutter
          console.groupEnd();
        });
        
        console.log('==================================================');
        console.groupEnd();
      }
    }, 10000);
  }
  
  // Add this method to initialize aggregation
  static startDataAggregation() {
    // Clear any existing timer
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
    }
    
    // Initialize buckets
    this.aggregationBuckets = {};
    
    // Process aggregated data every 10 seconds
    this.aggregationTimer = setInterval(() => {
      this.processAggregatedData();
    }, this.AGGREGATION_INTERVAL);
  }

  // Add this method to process collected data
  static processAggregatedData() {
    // Process each request's data bucket
    Object.keys(this.aggregationBuckets).forEach(requestId => {
      const observations = this.aggregationBuckets[requestId];
      if (!observations || observations.length === 0) return;
      
      // Find the request to get sensor type
      const request = store.getState().request.requestList.find(r => r.uuid === requestId);
      if (!request) return;
      
      // Get sensor type from the request
      const sensorType = request.featureOfInterest || '';
      
      // Use the properly imported DataAggregationUtils
      const aggregated = DataAggregationUtils.aggregateLocationData(
        observations,
        sensorType,
        this.AGGREGATION_INTERVAL,
        "sophisticated" // Use your sophisticated method
      );
      
      // Add request ID to the aggregated result
      aggregated.requestId = requestId;
      
      // Add original request properties needed for processing
      if (request.location) aggregated.location = request.location;
      if (request.featureOfInterest) aggregated.featureOfInterest = request.featureOfInterest;
      
      // Dispatch the aggregated observation
      store.dispatch({ 
        type: 'ADD_AGGREGATED_OBSERVATION', 
        observation: aggregated 
      });
      
      // Check threshold on the aggregated data
      if (ThresholdNotificationService && request) {
        ThresholdNotificationService.checkThreshold(aggregated, request);
      }
      
      // Clear the bucket after processing
      this.aggregationBuckets[requestId] = [];
    });
  }
}
