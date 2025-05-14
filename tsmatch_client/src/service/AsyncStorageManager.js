/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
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
      const allKeys = await AsyncStorage.getAllKeys();
      const statsKeys = allKeys.filter(key => 
        key.startsWith('sensor_stats_') || 
        key.startsWith('observation_data_')
      );
      
      if (statsKeys.length > 0) {
        await AsyncStorage.multiRemove(statsKeys);
        console.log(`Cleared statistics for ${statsKeys.length} sensors`);
      }
    } catch (error) {
      console.error('Error clearing all stats:', error);
    }
  }

  /**
   * Gets all observation data keys stored
   * 
   * @returns {Array} Array of sensor keys that have stored data
   */
  async getAllObservationKeys() {
    try {
      const allKeys = await AsyncStorage.getAllKeys();
      return allKeys
        .filter(key => key.startsWith('observation_data_'))
        .map(key => key.replace('observation_data_', ''));
    } catch (error) {
      console.error('Error getting all observation keys:', error);
      return [];
    }
  }
}

const asyncStorageManager = new AsyncStorageManager();
export default asyncStorageManager;
