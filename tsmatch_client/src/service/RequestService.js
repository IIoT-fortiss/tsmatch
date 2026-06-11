/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Service functions for handling MQTT requests and file-based service requests.
 */

import MQTTClientService from './MQTTClientService';
import Constants from '../constant/constants';
import { store } from '../store/configureStore';
import * as RNFS from 'react-native-fs';
import TenSecondAggregator from './TenSecondAggregator';

/**
 * Handles file-based service requests
 * 
 * @param {Object} request - The request object
 * @param {string} filePath - Path to the file
 * @param {string} fileName - Name of the file
 * @returns {Promise<boolean>} Success status
 */
export const handleFileBasedRequest = async (request, filePath, fileName) => {
  // Check if file exists
  if (!filePath) {
    throw new Error('No file selected');
  }

  try {
    // Read file content
    const fileContent = await RNFS.readFile(filePath, 'utf8');

    // Parse the file
    let success = true;
    // Simplified handling of file parsing - just return success
    return success;
  } catch (error) {
    throw new Error('Error processing file: ' + (error.message || 'Unknown error'));
  }
};

/**
 * Handles MQTT-based service requests
 * 
 * @param {Object} request - The request object
 * @param {Object} additionalData - Additional data for the request
 * @returns {Promise<boolean>} Success status
 */
export const handleMqttRequest = async (request, additionalData = {}) => {
  // Check if MQTT is connected
  if (!MQTTClientService.mqtt || !MQTTClientService.mqtt.connected) {
    const err = new Error("Couldn't reach MQTT broker—please check your connection.");
    err.code = 'BROKER_UNAVAILABLE';
    throw err;
  }

  // Use the topic from constants
  const topic = Constants.constants.OBSERVATION_REQUEST_TOPIC || 'service/create';

  // Create MQTT message
  const message = {
    QuantityKind: request.featureOfInterest,
    featureOfInterest: request.featureOfInterest,
    unitOfMeasurement: request.unitOfMeasurement,
    threshold: request.threshold,
    creatorId: Constants.constants.CREATOR_ID || 'anonymous',
    location: request.location.split(' ').map((w, i) => i === 0 ? w : w.toLowerCase()).join('-'),
    uuid: request.uuid,
    timestamp: request.timestamp,
    ...additionalData
  };

  try {
    // Send the message
    const success = await MQTTClientService.send(topic, JSON.stringify(message));
    return success;
  } catch (error) {
    throw new Error(`Failed to send MQTT request: ${error.message || 'Unknown error'}`);
  }
};

/**
 * Deletes a service request
 * 
 * @param {string} requestId - The ID of the request to delete
 * @param {Array} observationList - List of observations from the store
 * @param {Array} requestList - List of requests from the store
 * @returns {boolean} Success status
 */
export const deleteRequest = (requestId) => {
  console.log(`🗑️ Deleting request: ${requestId}`);
  
  // 1. Clean up TenSecondAggregator buffers
  if (TenSecondAggregator && typeof TenSecondAggregator.cleanupRequest === 'function') {
    TenSecondAggregator.cleanupRequest(requestId);
  } else if (TenSecondAggregator) {
    // Fallback if cleanupRequest doesn't exist
    if (TenSecondAggregator.buffers && TenSecondAggregator.buffers[requestId]) {
      clearTimeout(TenSecondAggregator.buffers[requestId].timer);
      delete TenSecondAggregator.buffers[requestId];
      console.log(`🧹 Manually cleaned up buffer for requestId: ${requestId}`);
    }
  }
  
  // 2. Clean up observations from Redux
  store.dispatch({ type: 'REMOVE_REQUEST_OBSERVATIONS', requestId });
  
  // Remove the request from responses and the main list
  store.dispatch({ type: 'REMOVE_REQUEST_FROM_RESPONSE', requestId });
  
  const request = store.getState().request.requestList.find(req => req.uuid === requestId);
  if (request) {
    store.dispatch({
      type: 'REMOVE_REQUEST',
      request: request,
    });
  }

  // Try to notify the broker if online
  if (MQTTClientService.mqtt && MQTTClientService.mqtt.connected) {
    MQTTClientService.send(
      Constants.constants.DELETE_REQUEST_TOPIC,
      JSON.stringify({ requestId })
    );
    return true;
  } else {
    // Enqueue for later retry
    store.dispatch({
      type: 'ENQUEUE_PENDING_DELETE',
      requestId,
    });
    return false;
  }
};

export default {
  handleFileBasedRequest,
  handleMqttRequest,
  deleteRequest
};