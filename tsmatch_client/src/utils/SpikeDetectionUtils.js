/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 *
 * Utility for detecting and logging sensor data spikes. 
 * Supports detection thresholds by sensor type, persistent spike tracking via AsyncStorage,
 * and retrieval or clearing of spike logs for each observation.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Detects if a new observation represents a significant spike
 * @param {Object} currentData - { value, timestamp }
 * @param {Array} historicalData - Array of { value, timestamp }
 * @param {String} sensorType - Type of sensor
 * @returns {Object|null} Spike data object or null if no spike detected
 */
export const detectSpike = (currentData, historicalData, sensorType = "") => {
  // Need at least some historical data to detect spikes
  if (!historicalData || historicalData.length < 5 || !currentData) {
    console.log('📈 Spike detection: insufficient data');
    return null;
  }

  // Get last 10 readings to establish baseline
  const recentReadings = historicalData
    .slice(-10)
    .filter(reading => reading && (reading.value !== null || reading.currently !== null));
  
  // Extract current value - check both properties
  const currentValue = parseFloat(currentData.value || currentData.currently);
  
  // Use consistent property access for history items too
  const values = recentReadings.map(r => parseFloat(r.value || r.currently));
  
  // Calculate average and standard deviation
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / values.length;
  
  // Calculate standard deviation
  const squareDiffs = values.map(value => Math.pow(value - avg, 2));
  const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / squareDiffs.length;
  const stdDev = Math.sqrt(avgSquareDiff);
  
  // Extract current value and most recent historical value
  const mostRecentHistorical = recentReadings[recentReadings.length - 1];
  const previousValue = parseFloat(mostRecentHistorical.value || mostRecentHistorical.currently);
  
  // Determine thresholds based on sensor type
  let thresholdMultiplier = 2.0; // Default threshold: 2 standard deviations
  let minDeltaThreshold = 0.5;   // Minimum absolute change to be considered a spike
  
  if (sensorType.toLowerCase().includes('temp')) {
    // Temperature sensors are often more stable
    thresholdMultiplier = 1.5;
    minDeltaThreshold = 0.8;
  } else if (sensorType.toLowerCase().includes('humid')) {
    // Humidity can vary more
    thresholdMultiplier = 2.0;
    minDeltaThreshold = 1.0;
  } else if (sensorType.toLowerCase().includes('press')) {
    // Pressure sensors
    thresholdMultiplier = 1.8;
    minDeltaThreshold = 1.0;
  } else if (sensorType.toLowerCase().includes('light')) {
    // Light sensors vary a lot
    thresholdMultiplier = 3.0;
    minDeltaThreshold = 50;
  }
  
  // Calculate change and determine if it's a spike
  const absoluteChange = Math.abs(currentValue - previousValue);
  const percentChange = (absoluteChange / Math.abs(previousValue)) * 100;
  const isSignificantDeviation = absoluteChange > stdDev * thresholdMultiplier;
  const exceedsMinThreshold = absoluteChange >= minDeltaThreshold;
  
  if (isSignificantDeviation && exceedsMinThreshold) {
    // Calculate time window in minutes
    const timeDiff = currentData.timestamp - mostRecentHistorical.timestamp;
    const timeWindowMinutes = Math.max(1, Math.round(timeDiff / 60000));
    
    // Determine if it's rising or falling
    const direction = currentValue > previousValue ? 'rising' : 'falling';
    
    // Get unit of measurement
    let unit = '';
    if (sensorType.toLowerCase().includes('temp')) unit = '°C';
    else if (sensorType.toLowerCase().includes('humid')) unit = '%';
    else if (sensorType.toLowerCase().includes('press')) unit = 'hPa';
    else if (sensorType.toLowerCase().includes('light')) unit = 'lux';
    
    // Return spike information
    return {
      timestamp: currentData.timestamp,
      value: currentValue,
      previousValue: previousValue,
      change: absoluteChange.toFixed(2),
      direction,
      timeWindowMinutes,
      unit,
      percentChange: percentChange.toFixed(1),
      stdDev: stdDev.toFixed(2)
    };
  }
  
  return null;
};

/**
 * Logs a spike event to AsyncStorage
 * @param {String} observationKey - The observation identifier
 * @param {Object} spikeData - The spike data object
 */
export const logSpike = async (observationKey, spikeData) => {
  try {
    if (!observationKey || !spikeData) return;
    
    const storageKey = `spikes_${observationKey}`;
    
    // Retrieve existing spikes
    let spikes = [];
    try {
      const existingData = await AsyncStorage.getItem(storageKey);
      if (existingData) {
        spikes = JSON.parse(existingData);
      }
    } catch (error) {
      console.error('Error retrieving spikes data:', error);
    }
    
    // Add new spike to the beginning (most recent first)
    spikes.unshift(spikeData);
    
    // Keep only the most recent 50 spikes
    if (spikes.length > 50) {
      spikes = spikes.slice(0, 50);
    }
    
    // Save updated spikes list
    await AsyncStorage.setItem(storageKey, JSON.stringify(spikes));
  } catch (error) {
    console.error('Error logging spike:', error);
  }
};

/**
 * Retrieves spike data for a specific observation
 * @param {String} observationKey - The observation identifier
 * @returns {Array} Array of spike data objects
 */
export const getSpikes = async (observationKey) => {
  try {
    if (!observationKey) return [];
    
    const storageKey = `spikes_${observationKey}`;
    const spikesData = await AsyncStorage.getItem(storageKey);
    
    if (spikesData) {
      return JSON.parse(spikesData);
    }
    
    return [];
  } catch (error) {
    console.error('Error retrieving spikes:', error);
    return [];
  }
};

/**
 * Clears all spike data for a specific observation
 * @param {String} observationKey - The observation identifier
 * @returns {Boolean} Success indicator
 */
export const clearSpikes = async (observationKey) => {
  try {
    if (!observationKey) return false;
    
    const storageKey = `spikes_${observationKey}`;
    await AsyncStorage.removeItem(storageKey);
    return true;
  } catch (error) {
    console.error('Error clearing spikes:', error);
    return false;
  }
};
