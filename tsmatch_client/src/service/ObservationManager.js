/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Manages persistent observation storage, timestamp validation, 
 *              min/max statistics, and in-memory caching for efficient retrieval.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import _ from 'underscore';
import store from '../config/store';
import asyncStorageManager from './AsyncStorageManager';

class ObservationManager {
  constructor() {
    this.cache = {};
    this.isInitialized = false;
  }

  /**
   * Initialize the service - load recent observations into memory
   */
  async initialize() {
    if (this.isInitialized) return;
    
    try {
      // Load a small subset of recent observations into memory for quick access
      const allKeys = await AsyncStorage.getAllKeys();
      const obsKeys = allKeys.filter(key => key.startsWith('observation_'));
      
      // Just take the most recent 100 observations
      const recentKeys = obsKeys.slice(-100);
      
      if (recentKeys.length > 0) {
        const obsValues = await AsyncStorage.multiGet(recentKeys);
        obsValues.forEach(([key, value]) => {
          if (value) {
            try {
              this.cache[key] = JSON.parse(value);
            } catch (e) {
              // Skip invalid items
            }
          }
        });
      }
      
      this.isInitialized = true;
      
      // Start cleaning observations in the background
      this.cleanInvalidTimestamps();
      
      return true;
    } catch (error) {
      console.error('Error initializing ObservationManager:', error);
      return false;
    }
  }
  
  /**
   * Get observations for a specific request and location
   */
  async getObservations(requestId, location, options = {}) {
    const { limit = 100, skipValidation = false } = options;
    
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }
      
      // First check cache
      const cacheKey = `${requestId}-${location}`;
      if (this.cache[cacheKey]) {
        return this.cache[cacheKey].slice(0, limit);
      }
      
      // Otherwise load from storage
      const allKeys = await AsyncStorage.getAllKeys();
      const obsKeys = allKeys.filter(key => 
        key.startsWith(`observation_${requestId}_`) && 
        key.includes(`_${location}_`)
      );
      
      // Limit the number of keys we process
      const keysToProcess = obsKeys.slice(-limit);
      
      if (keysToProcess.length > 0) {
        const obsValues = await AsyncStorage.multiGet(keysToProcess);
        const observations = [];
        
        obsValues.forEach(([key, value]) => {
          if (value) {
            try {
              const obs = JSON.parse(value);
              
              // Validate timestamp if needed
              if (!skipValidation && !this.hasValidTimestamp(obs)) {
                // Fix the timestamp and save
                obs.timestamp = Date.now();
                AsyncStorage.setItem(key, JSON.stringify(obs));
              }
              
              observations.push(obs);
            } catch (e) {
              // Skip invalid items
            }
          }
        });
        
        // Sort by timestamp
        observations.sort((a, b) => a.timestamp - b.timestamp);
        
        // Cache the result
        this.cache[cacheKey] = observations;
        
        return observations;
      }
      
      return [];
    } catch (error) {
      console.error('Error getting observations:', error);
      return [];
    }
  }
  
  /**
   * Add a new observation and ensure it has a valid timestamp
   * 
   * @param {Object} observation - The observation to add
   */
  async addObservation(observation) {
    try {
      // Ensure valid timestamp
      if (!this.hasValidTimestamp(observation)) {
        observation.timestamp = Date.now();
      }
      
      // Generate unique ID if needed
      if (!observation.id) {
        observation.id = `obs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      }
      
      // Save to storage
      const key = `observation_${observation.requestId}_${observation.location}_${observation.id}`;
      await AsyncStorage.setItem(key, JSON.stringify(observation));
      
      // Update cache
      const cacheKey = `${observation.requestId}-${observation.location}`;
      if (this.cache[cacheKey]) {
        this.cache[cacheKey].push(observation);
        // Keep cache size reasonable
        if (this.cache[cacheKey].length > 200) {
          this.cache[cacheKey] = this.cache[cacheKey].slice(-150);
        }
      }
      
      // Update min/max statistics
      this.updateObservationStats(observation);
      
      // Also add to Redux store
      store.dispatch({ type: "ADD_OBSERVATION", observation });
      
      return true;
    } catch (error) {
      console.error('Error adding observation:', error);
      return false;
    }
  }
  
  /**
   * Update the min/max statistics for an observation
   * 
   * @param {Object} observation - The observation to update statistics for
   */
  async updateObservationStats(observation) {
    try {
      if (!observation || !observation.requestId || !observation.location) return;
      
      // Create a key that matches the one used in Updates.js
      const sensorKey = `${observation.requestId}-${observation.location}`;
      
      // Get current value
      const value = parseFloat(observation.value);
      if (isNaN(value)) return;
      
      // Get existing min/max
      const stats = await asyncStorageManager.getMinMax(sensorKey);
      
      if (stats) {
        // Update if new min or max found
        let updated = false;
        let min = stats.min;
        let max = stats.max;
        
        if (value < min) {
          min = value;
          updated = true;
        }
        
        if (value > max) {
          max = value;
          updated = true;
        }
        
        if (updated) {
          await asyncStorageManager.saveMinMax(sensorKey, min, max);
          console.log(`Updated stats for ${sensorKey}: min=${min}, max=${max}`);
        }
      } else {
        // No existing stats, create new entry
        await asyncStorageManager.saveMinMax(sensorKey, value, value);
        console.log(`Created new stats for ${sensorKey}: min=${value}, max=${value}`);
      }
    } catch (error) {
      console.error('Error updating observation stats:', error);
    }
  }
  
  /**
   * Check if an observation has a valid timestamp
   */
  hasValidTimestamp(observation) {
    if (!observation || !observation.timestamp) return false;
    
    const timestamp = Number(observation.timestamp);
    const minValidTimestamp = 946684800000; // Jan 1, 2000
    const maxValidTimestamp = 4102444800000; // Jan 1, 2100
    
    return !isNaN(timestamp) && timestamp >= minValidTimestamp && timestamp <= maxValidTimestamp;
  }
  
  /**
   * Clean invalid timestamps in the background
   */
  async cleanInvalidTimestamps() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const obsKeys = allKeys.filter(key => key.startsWith('observation_'));
      
      let processed = 0;
      let fixed = 0;
      
      // Process in batches to avoid blocking the UI
      for (let i = 0; i < obsKeys.length; i += 100) {
        const batchKeys = obsKeys.slice(i, i + 100);
        const batchValues = await AsyncStorage.multiGet(batchKeys);
        
        const fixPromises = [];
        
        batchValues.forEach(([key, value]) => {
          if (value) {
            try {
              const obs = JSON.parse(value);
              processed++;
              
              if (!this.hasValidTimestamp(obs)) {
                obs.timestamp = Date.now();
                fixPromises.push(AsyncStorage.setItem(key, JSON.stringify(obs)));
                fixed++;
              }
            } catch (e) {
              // Skip invalid items
            }
          }
        });
        
        await Promise.all(fixPromises);
        
        // Pause between batches to allow other operations
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      console.log(`ObservationManager: Processed ${processed} observations, fixed ${fixed} timestamps`);
    } catch (error) {
      console.error('Error cleaning timestamps:', error);
    }
  }
}

const observationManager = new ObservationManager();
export default observationManager;
