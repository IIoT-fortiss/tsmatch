/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Utility functions for inspecting and resetting MQTT-related application settings
 * stored in AsyncStorage. Designed for debugging and troubleshooting purposes.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export default class DebugUtils {
  /**
   * Dumps all MQTT-related settings from AsyncStorage to console
   */
  static async dumpMQTTSettings() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const mqttKeys = keys.filter(key => 
        key.startsWith('brokerSettings_') || 
        key === 'activeEnvironment'
      );
      
      console.log('====== MQTT Debug Information ======');
      console.log('Found MQTT-related keys:', mqttKeys);
      
      const results = await AsyncStorage.multiGet(mqttKeys);
      results.forEach(([key, value]) => {
        try {
          const parsed = JSON.parse(value);
          console.log(`${key}:`, parsed);
        } catch (e) {
          console.log(`${key}: ${value}`);
        }
      });
      
      console.log('===================================');
      return { success: true, data: results };
    } catch (error) {
      console.error('Error dumping MQTT settings:', error);
      return { success: false, error };
    }
  }

  /**
   * Resets all MQTT settings to force reconfiguration
   */
  static async resetMQTTSettings() {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const mqttKeys = keys.filter(key => 
        key.startsWith('brokerSettings_') || 
        key === 'activeEnvironment'
      );
      
      await AsyncStorage.multiRemove(mqttKeys);
      console.log('All MQTT settings have been reset.');
      return { success: true };
    } catch (error) {
      console.error('Error resetting MQTT settings:', error);
      return { success: false, error };
    }
  }
}
