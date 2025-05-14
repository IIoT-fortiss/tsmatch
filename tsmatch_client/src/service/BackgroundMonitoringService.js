/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: Service managing background sensor monitoring and persistent notifications,
 * including observation history tracking, state control, and system-wide notifications.
 */

import { 
  setupNotificationChannels, 
  createOrUpdatePersistentNotification,
  showNotification,
  cancelAllSensorNotifications,
  cancelNotification
} from '../utils/NotificationUtils';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Storage key for observation history
const OBSERVATION_HISTORY_KEY = '@sensor_app:observation_history';

// Singleton for managing background monitoring state
class BackgroundMonitoringService {
  constructor() {
    this.enabled = false;
    this.detailedNotifications = false;
    this.callbacks = [];
    this.callbackId = 0;
    this.notificationsSetup = false;
    this.activeNotificationIds = {}; // Track notification IDs by observation key
    this.lastObservations = []; // Store the last set of observations
    this.observationHistory = {}; // Store all observations historically by key
    
    // Load saved history from AsyncStorage
    this.loadObservationHistory();
  }

  // Load observation history from AsyncStorage
  async loadObservationHistory() {
    try {
      const historyJson = await AsyncStorage.getItem(OBSERVATION_HISTORY_KEY);
      if (historyJson) {
        this.observationHistory = JSON.parse(historyJson);
        console.log(`Loaded observation history for ${Object.keys(this.observationHistory).length} sensors`);
      }
    } catch (error) {
      console.error('Error loading observation history:', error);
    }
  }

  // Save observation history to AsyncStorage
  async saveObservationHistory() {
    try {
      const historyJson = JSON.stringify(this.observationHistory);
      await AsyncStorage.setItem(OBSERVATION_HISTORY_KEY, historyJson);
      console.log(`Saved observation history for ${Object.keys(this.observationHistory).length} sensors`);
    } catch (error) {
      console.error('Error saving observation history:', error);
    }
  }

  // Clear all history
  async clearObservationHistory() {
    try {
      this.observationHistory = {};
      await AsyncStorage.removeItem(OBSERVATION_HISTORY_KEY);
      console.log('Cleared observation history');
      return true;
    } catch (error) {
      console.error('Error clearing observation history:', error);
      return false;
    }
  }

  isEnabled() {
    return this.enabled;
  }

  isDetailedNotificationsEnabled() {
    return this.detailedNotifications;
  }

  async setupNotifications() {
    if (this.notificationsSetup) return;
    
    try {
      await setupNotificationChannels();
      this.notificationsSetup = true;
      return true;
    } catch (error) {
      console.error('Error setting up notifications:', error);
      return false;
    }
  }
  
  async toggleEnabled() {
    // Make sure notifications are set up first
    await this.setupNotifications();
    
    // Store previous state before changing
    const wasEnabled = this.enabled;
    
    // Toggle state
    this.enabled = !this.enabled;
    
    // If turning off, remove all sensor notifications
    if (!this.enabled) {
      await this.clearAllSensorNotifications();
    } else {
      // Always show a push notification when enabling, regardless of previous state
      try {
        // Add a delay to make sure Android notices this is a new notification
        await new Promise(resolve => setTimeout(resolve, 300));
        
        await showNotification(
          'Background Monitoring Started',
          'The app will continue monitoring sensors in the background',
          'default' // Use the default channel for this push notification
        );
      } catch (err) {
        console.error("Error showing background monitoring notification:", err);
      }
      
      // If detailed notifications are also enabled, create them immediately
      if (this.detailedNotifications && this.lastObservations.length > 0) {
        await this.createInitialDetailedNotifications();
      }
    }
    
    // Notify all registered callbacks about the state change
    this.notifyCallbacks();
    
    return this.enabled;
  }

  async toggleDetailedNotifications() {
    this.detailedNotifications = !this.detailedNotifications;
    
    // If turning off detailed notifications, remove all sensor notifications
    if (!this.detailedNotifications) {
      await this.clearAllSensorNotifications();
    } 
    // If turning on AND background monitoring is also on, create notifications immediately
    else if (this.enabled && this.lastObservations.length > 0) {
      await this.createInitialDetailedNotifications();
    }
    
    // Notify all registered callbacks about the state change
    this.notifyCallbacks();
    
    return this.detailedNotifications;
  }

  // New method to create initial notifications when turning on features
  async createInitialDetailedNotifications() {
    if (!this.enabled || !this.detailedNotifications || this.lastObservations.length === 0) {
      return;
    }
    
    // Create persistent notifications for each observation
    for (const obs of this.lastObservations) {
      if (obs.key && obs.title && obs.currently !== undefined && obs.min !== undefined && obs.max !== undefined) {
        // Create a stable notification ID based on the observation key
        const notificationId = `sensor_${obs.key.replace(/[^a-zA-Z0-9]/g, '_')}`;
        this.activeNotificationIds[obs.key] = notificationId;
        
        // Format values with proper spacing
        const unit = obs.unit || '';
        const sensorType = obs.sensorType || 'Sensor';
        const current = `${obs.currently}${unit}`;
        const min = `${obs.min}${unit}`;
        const max = `${obs.max}${unit}`;
        
        // Create a compact title with sensor type and current value
        const notificationTitle = `${sensorType}: ${current}`;
        
        // Add location information
        let locationText = '';
        if (obs.room) {
          locationText = `Room: ${obs.room}<br/>`;
        } else if (obs.location) {
          locationText = `Location: ${obs.location}<br/>`;
        } else if (obs.sensorLocation) {
          locationText = `Sensor location: ${obs.sensorLocation}<br/>`;
        }
        
        // Create an expandable body with more details using HTML tags
        const timestamp = new Date().toLocaleTimeString();
        const notificationBody = `${locationText}Current: ${current} | Min: ${min} | Max: ${max}<br/><br/>Last updated: ${timestamp}`;
        
        // Create the persistent notification silently (it will just appear in the notification center)
        await createOrUpdatePersistentNotification(
          notificationId,
          notificationTitle,
          notificationBody,
          'sensor-monitoring-channel',
          true // Set expandable to true
        );
      }
    }
  }

  async clearAllSensorNotifications() {
    await cancelAllSensorNotifications();
    this.activeNotificationIds = {};
  }

  // Get historical data for a specific sensor
  getObservationHistory(sensorKey) {
    return this.observationHistory[sensorKey] || [];
  }

  // Get all historical data
  getAllObservationHistory() {
    return this.observationHistory;
  }

  // Update the batch notification processing to ensure all notifications show up
  async updateNotificationsForObservations(observations) {
    // Store the observations for later use
    if (observations && observations.length > 0) {
      this.lastObservations = [...observations];
      
      let historyUpdated = false;
      
      // Store each observation historically by key with timestamp
      for (const obs of observations) {
        if (obs.key) {
          if (!this.observationHistory[obs.key]) {
            this.observationHistory[obs.key] = [];
          }
          
          // Add timestamp if not present
          const observationWithTimestamp = { 
            ...obs, 
            timestamp: obs.timestamp || Date.now() 
          };
          
          // Store in history - will be kept indefinitely
          this.observationHistory[obs.key].push(observationWithTimestamp);
          historyUpdated = true;
        }
      }
      
      // Save to AsyncStorage if history was updated
      if (historyUpdated) {
        this.saveObservationHistory();
      }
    }
    
    // Exit if detailed notifications or background monitoring are off
    if (!this.enabled || !this.detailedNotifications) {
      return;
    }
    
    const useObservations = this.lastObservations;
    
    if (useObservations.length === 0) {
      return; // No data to display
    }
    
    // Keep track of updated notifications
    const updatedNotifications = new Set();
    
    // Add cache to avoid updating notifications that haven't changed
    const notificationCache = new Map();
    
    // Collect all notification updates
    const notificationsToUpdate = [];
    
    // Update notifications for each observation
    for (const obs of useObservations) {
      if (obs.key && obs.title && obs.currently !== undefined && obs.min !== undefined && obs.max !== undefined) {
        try {
          // Create a stable notification ID based on the observation key
          const notificationId = `sensor_${obs.key.replace(/[^a-zA-Z0-9]/g, '_')}`;
          
          // Mark this notification as updated
          updatedNotifications.add(notificationId);
          this.activeNotificationIds[obs.key] = notificationId;
          
          // Format values with proper spacing
          const unit = obs.unit || '';
          const sensorType = obs.sensorType || 'Sensor';
          const current = `${obs.currently}${unit}`;
          const min = `${obs.min}${unit}`;
          const max = `${obs.max}${unit}`;
          
          // Add location information
          let locationText = '';
          if (obs.room) {
            locationText = `Room: ${obs.room}<br/>`;
          } else if (obs.location) {
            locationText = `Location: ${obs.location}<br/>`;
          } else if (obs.sensorLocation) {
            locationText = `Sensor location: ${obs.sensorLocation}<br/>`;
          }
          
          // Generate content hash to detect changes (include location)
          const contentHash = `${current}|${min}|${max}|${locationText}`;
          
          // Skip if content hasn't changed
          if (notificationCache.get(notificationId) === contentHash) {
            continue;
          }
          
          // Create a compact title with sensor type and current value
          const notificationTitle = `${sensorType}: ${current}`;
          
          // Create an expandable body with more details using HTML tags
          const timestamp = new Date().toLocaleTimeString();
          const notificationBody = `${locationText}Current: ${current} | Min: ${min} | Max: ${max}<br/><br/>Last updated: ${timestamp}`;
          
          // Queue this notification for update
          notificationsToUpdate.push({
            id: notificationId,
            title: notificationTitle,
            body: notificationBody
          });
          
          // Save content hash to cache
          notificationCache.set(notificationId, contentHash);
        } catch (error) {
          console.error('Error preparing notification for observation:', error);
        }
      }
    }
    
    // Process notifications in batches with longer delays between them
    // This helps prevent Android from grouping updates and showing them as alerts
    const BATCH_SIZE = 2;
    const BATCH_DELAY_MS = 1000;
    
    for (let i = 0; i < notificationsToUpdate.length; i += BATCH_SIZE) {
      const batch = notificationsToUpdate.slice(i, i + BATCH_SIZE);
      
      for (const notification of batch) {
        await createOrUpdatePersistentNotification(
          notification.id,
          notification.title,
          notification.body,
          'sensor-monitoring-channel',
          true // Set expandable to true
        );
        
        // Small delay between individual notifications in the same batch
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // Larger delay between batches
      if (i + BATCH_SIZE < notificationsToUpdate.length) {
        await new Promise(resolve => setTimeout(resolve, BATCH_DELAY_MS));
      }
    }
    
    // Remove stale notifications
    try {
      for (const [obsKey, notificationId] of Object.entries(this.activeNotificationIds)) {
        if (!this.lastObservations.some(obs => obs.key === obsKey) && 
            !updatedNotifications.has(notificationId)) {
          await cancelNotification(notificationId);
          delete this.activeNotificationIds[obsKey];
        }
      }
    } catch (error) {
      console.error('Error cleaning up stale notifications:', error);
    }
  }

  async sendDetailedNotificationsForObservations(observations) {
    return this.updateNotificationsForObservations(observations);
  }

  addStateChangeListener(callback) {
    const id = this.callbackId++;
    this.callbacks.push({ id, callback });
    return id;
  }

  removeStateChangeListener(id) {
    this.callbacks = this.callbacks.filter(cb => cb.id !== id);
  }

  notifyCallbacks() {
    this.callbacks.forEach(cb => {
      try {
        cb.callback(this.enabled, this.detailedNotifications);
      } catch (error) {
        console.error('Error in background monitoring callback:', error);
      }
    });
  }
}

export default new BackgroundMonitoringService();
