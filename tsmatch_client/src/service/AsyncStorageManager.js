/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: AsyncStorage manager for persisting sensor statistics and observations,
 * including min/max value tracking and complete data caching across app restarts.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * This service manages persisting statistical data in AsyncStorage so
 * min/max values can be preserved across app restarts.
 */
class AsyncStorageManager {
  /**
   * Saves the min and max values for a specific sensor.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   * @param {number} min - Minimum value
   * @param {number} max - Maximum value
   */
  async saveMinMax(sensorKey, min, max) {
    try {
      if (!sensorKey || min == null || max == null) return;
      
      const statsKey = `sensor_stats_${sensorKey}`;
      const statsData = JSON.stringify({ min, max });
      await AsyncStorage.setItem(statsKey, statsData);
    } catch (error) {
      console.error('Error saving min/max values:', error);
    }
  }

  /**
   * Retrieves the stored min and max values for a specific sensor.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   * @returns {Object|null} - Object containing min and max values, or null if not found
   */
  async getMinMax(sensorKey) {
    try {
      if (!sensorKey) return null;
      
      const statsKey = `sensor_stats_${sensorKey}`;
      const statsData = await AsyncStorage.getItem(statsKey);
      
      if (statsData) {
        return JSON.parse(statsData);
      }
      
      return null;
    } catch (error) {
      console.error('Error retrieving min/max values:', error);
      return null;
    }
  }

  /**
   * Updates the min and max values for a sensor, preserving historical values.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   * @param {number} currentMin - Current minimum value
   * @param {number} currentMax - Current maximum value
   * @returns {Object} - Object containing the updated min and max values
   */
  async updateMinMax(sensorKey, currentMin, currentMax) {
    try {
      if (!sensorKey || currentMin == null || currentMax == null) {
        return { min: currentMin, max: currentMax };
      }
      
      // Get existing stats
      const existingStats = await this.getMinMax(sensorKey);
      
      let min = currentMin;
      let max = currentMax;
      
      if (existingStats) {
        // Use the lowest min value
        if (existingStats.min < min) {
          min = existingStats.min;
        }
        
        // Use the highest max value
        if (existingStats.max > max) {
          max = existingStats.max;
        }
      }
      
      // Save the updated values
      await this.saveMinMax(sensorKey, min, max);
      
      return { min, max };
    } catch (error) {
      console.error('Error updating min/max values:', error);
      return { min: currentMin, max: currentMax };
    }
  }

  /**
   * Saves complete observation data for a specific sensor key.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   * @param {Object} observationData - Full observation data including values and timestamps
   */
  async saveObservationData(sensorKey, observationData) {
    try {
      if (!sensorKey || !observationData) return;
      
      const dataKey = `observation_data_${sensorKey}`;
      const dataToStore = JSON.stringify(observationData);
      await AsyncStorage.setItem(dataKey, dataToStore);
      
      console.log(`Saved complete data for sensor ${sensorKey}`);
    } catch (error) {
      console.error('Error saving observation data:', error);
    }
  }

  /**
   * Retrieves the complete observation data for a specific sensor.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   * @returns {Object|null} - Full observation data or null if not found
   */
  async getObservationData(sensorKey) {
    try {
      if (!sensorKey) return null;
      
      const dataKey = `observation_data_${sensorKey}`;
      const storedData = await AsyncStorage.getItem(dataKey);
      
      if (storedData) {
        return JSON.parse(storedData);
      }
      
      return null;
    } catch (error) {
      console.error('Error retrieving observation data:', error);
      return null;
    }
  }

  /**
   * Clears the stored statistics for a specific sensor.
   * 
   * @param {string} sensorKey - The unique key for this sensor
   */
  async clearStats(sensorKey) {
    try {
      if (!sensorKey) return;
      
      const statsKey = `sensor_stats_${sensorKey}`;
      const dataKey = `observation_data_${sensorKey}`;
      
      await AsyncStorage.multiRemove([statsKey, dataKey]);
    } catch (error) {
      console.error('Error clearing stats:', error);
    }
  }

  /**
   * Clears all stored statistics for all sensors.
   */
  async clearAllStats() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      
      // Filter keys related to stats/observations
      const statsKeys = keys.filter(key => 
        key.includes('stats') || 
        key.includes('observation') || 
        key.includes('graph_') ||
        key.includes('sensor_data')
      );
      
      if (statsKeys.length > 0) {
        await AsyncStorage.multiRemove(statsKeys);
      }
      
      return true;
    } catch (error) {
      console.error('Error clearing all stats:', error);
      throw error;
    }
  }

  /**
   * Gets all observation data keys stored
   * 
   * @returns {Array} Array of sensor keys that have stored data
   */
  async getAllObservationKeys() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      return keys.filter(key => 
        key.includes('observation') || 
        key.startsWith('OBSERVATION_')
      );
    } catch (error) {
      console.error('Error getting observation keys:', error);
      throw error;
    }
  }

  async getStorageStats() {
    try {
      // Add a small artificial delay to ensure we're not returning too quickly
      // which could cause React to miss state updates
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const keys = await AsyncStorage.getAllKeys();
      
      // Filter keys related to observations
      const obsKeys = keys.filter(key => 
        key.includes('observation') || 
        key.includes('graph') || 
        key.includes('sensor') ||
        key.includes('spike') ||
        key.includes('room_buffer') ||
        key.includes('history') ||
        key.startsWith('OBSERVATION_')
      );
      
      let totalDataPoints = 0;
      let oldestData = new Date();
      let newestData = new Date(0);
      let sensorTypes = new Set();
      let totalStorageSize = 0;
      
      // Process keys to calculate statistics
      for (let key of obsKeys) {
        try {
          const data = await AsyncStorage.getItem(key);
          
          if (data) {
            totalStorageSize += data.length;
            const parsed = JSON.parse(data);
            
            if (Array.isArray(parsed)) {
              totalDataPoints += parsed.length;
              
              if (parsed.length > 0) {
                if (parsed[0].timestamp) {
                  const firstTimestamp = new Date(parsed[0].timestamp);
                  const lastTimestamp = new Date(parsed[parsed.length - 1].timestamp);
                  
                  if (firstTimestamp < oldestData) oldestData = firstTimestamp;
                  if (lastTimestamp > newestData) newestData = lastTimestamp;
                }
                
                if (parsed[0].sensorType) {
                  sensorTypes.add(parsed[0].sensorType);
                }
              }
            } else if (parsed && typeof parsed === 'object') {
              if (parsed.timestamps && Array.isArray(parsed.timestamps)) {
                totalDataPoints += parsed.timestamps.length;
                
                if (parsed.timestamps.length > 0) {
                  const firstTimestamp = new Date(parsed.timestamps[0]);
                  const lastTimestamp = new Date(parsed.timestamps[parsed.timestamps.length - 1]);
                  
                  if (firstTimestamp < oldestData) oldestData = firstTimestamp;
                  if (lastTimestamp > newestData) newestData = lastTimestamp;
                }
              }
              
              if (parsed.sensorType) {
                sensorTypes.add(parsed.sensorType);
              }
            }
          }
        } catch (parseError) {
          // Skip individual item parsing errors
          console.warn(`Error parsing data for key ${key}:`, parseError);
        }
      }
      
      // Convert storage size to KB
      const estimatedStorageKB = Math.round(totalStorageSize / 1024);
      
      return {
        totalSensors: sensorTypes.size,
        totalDataPoints,
        oldestData: isNaN(oldestData.getTime()) ? new Date(0) : oldestData,
        newestData: isNaN(newestData.getTime()) ? new Date() : newestData,
        estimatedStorageKB
      };
    } catch (error) {
      console.error('Error getting storage stats:', error);
      throw error;
    }
  }

  async deleteOlderThan(sensorKey, date) {
    try {
      const data = await AsyncStorage.getItem(sensorKey);
      if (!data) return;
      
      const parsed = JSON.parse(data);
      let modified = false;
      
      // Handle array format
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter(item => {
          if (!item.timestamp) return true;
          return new Date(item.timestamp) >= date;
        });
        
        if (filtered.length !== parsed.length) {
          await AsyncStorage.setItem(sensorKey, JSON.stringify(filtered));
          modified = true;
        }
      } 
      // Handle object with timestamps array format
      else if (parsed && parsed.timestamps && Array.isArray(parsed.timestamps)) {
        const cutoffTime = date.getTime();
        const newTimestamps = [];
        const newValues = [];
        
        // Find the index where we should start keeping data
        let startIdx = parsed.timestamps.findIndex(ts => new Date(ts).getTime() >= cutoffTime);
        
        if (startIdx === -1) {
          // All data is older than the cutoff
          startIdx = parsed.timestamps.length;
        }
        
        if (startIdx > 0) {
          // Keep only data after the cutoff
          parsed.timestamps = parsed.timestamps.slice(startIdx);
          
          if (parsed.values && Array.isArray(parsed.values)) {
            parsed.values = parsed.values.slice(startIdx);
          }
          
          await AsyncStorage.setItem(sensorKey, JSON.stringify(parsed));
          modified = true;
        }
      }
      
      return modified;
    } catch (error) {
      console.error(`Error deleting older data for ${sensorKey}:`, error);
      throw error;
    }
  }
}

const asyncStorageManager = new AsyncStorageManager();
export default asyncStorageManager;
