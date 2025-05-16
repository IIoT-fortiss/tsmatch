/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Background monitoring service using react-native-background-actions and Notifee.
 *              Manages background task execution, sensor observation fetching, and persistent notifications.
 */

import BackgroundService from 'react-native-background-actions';
import notifee, { AndroidImportance } from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ThresholdNotificationService from './ThresholdNotificationService';

// Configuration for the background task
const backgroundOptions = {
  taskName: 'SensorMonitoring',
  taskTitle: 'Sensor Monitoring',
  taskDesc: 'Monitoring sensors in background',
  taskIcon: {
    name: 'ic_launcher',
    type: 'mipmap',
  },
  color: '#3B82F6',
  parameters: {
    delay: 15000, // 15 seconds between updates
  },
};

// Create notification channel
export const setupNotifications = async () => {
  try {
    await notifee.createChannel({
      id: 'sensor-monitoring-channel',
      name: 'Sensor Monitoring',
      description: 'Channel for sensor monitoring notifications',
      lights: false,
      vibration: false,
      importance: AndroidImportance.DEFAULT,
    });
    console.log("Notification channel created");
  } catch (error) {
    console.error('Error setting up notifications:', error);
  }
};

let activeStore = null;
let activeFetchFunction = null;

// Simple background task
const simpleBackgroundTask = async () => {
  // Sleep function to keep task alive
  const sleep = (time) => new Promise((resolve) => setTimeout(() => resolve(), time));

  // Loop that repeats the task
  await new Promise(async (resolve) => {
    // Function to run in the background
    const runBackgroundTask = async () => {
      try {
        // Check if monitoring is still enabled
        const isEnabled = await AsyncStorage.getItem('background_monitoring_enabled');
        if (isEnabled !== 'true') {
          console.log("Background monitoring disabled");
          return;
        }

        // Fetch new observations if function is available
        if (activeFetchFunction && typeof activeFetchFunction === 'function') {
          try {
            console.log("Running background fetch...");
            await activeFetchFunction(true);
            
            // Check for threshold alerts in the background
            if (activeStore && activeStore.getState) {
              const state = activeStore.getState();
              const observations = state.observation?.observationList || [];
              const requests = state.request?.requestList || [];
              
              // Process recent observations for threshold alerts
              for (const observation of observations) {
                if (observation.timestamp > Date.now() - 300000) { // Only check last 5 minutes
                  const request = requests.find(r => r.uuid === observation.requestId);
                  if (request) {
                    await ThresholdNotificationService.checkThreshold(observation, request);
                  }
                }
              }
            }
          } catch (fetchError) {
            console.error("Error calling fetch function:", fetchError);
          }
        } else {
          console.warn("No valid fetch function available for background task");
        }

        // Update notification
        if (activeStore && activeStore.getState) {
          const state = activeStore.getState();
          const observationList = state.observation?.observationList || [];
          await updateNotification(observationList);
        } else {
          await showBasicNotification();
        }
      } catch (error) {
        console.error('Error in background task:', error);
        await showBasicNotification();
      }
    };

    // Initial execution
    await runBackgroundTask();

    // Loop with sleep in between
    while (await BackgroundService.isRunning()) {
      await sleep(backgroundOptions.parameters.delay);
      await runBackgroundTask();
    }
  });
};

// Show notification with sensor data
const updateNotification = async (observationList) => {
  try {
    if (!observationList || observationList.length === 0) {
      await showBasicNotification();
      return;
    }

    // Get the most recently updated observation
    const sortedObservations = [...observationList].sort((a, b) => b.lastUpdate - a.lastUpdate);
    const latestObservation = sortedObservations[0];

    if (!latestObservation) {
      await showBasicNotification();
      return;
    }

    const notificationTitle = 'Sensor Monitoring Active';
    const notificationBody = `Latest: ${latestObservation.sensorType} - ${latestObservation.currently}${latestObservation.unit}`;

    await notifee.displayNotification({
      title: notificationTitle,
      body: notificationBody,
      android: {
        channelId: 'sensor-monitoring-channel',
        ongoing: true,
        smallIcon: 'ic_notification',
        importance: AndroidImportance.LOW,
      },
    });

    console.log("Updated notification with sensor data");

  } catch (error) {
    console.error('Error updating notification:', error);
    await showBasicNotification();
  }
};

// Basic notification when no data available
const showBasicNotification = async () => {
  try {
    await notifee.displayNotification({
      title: 'Sensor Monitoring Active',
      body: 'Waiting for sensor data...',
      android: {
        channelId: 'sensor-monitoring-channel',
        ongoing: true,
        smallIcon: 'ic_notification',
        importance: AndroidImportance.LOW,
      },
    });

    console.log("Showed basic notification");

  } catch (error) {
    console.error('Error showing basic notification:', error);
  }
};

// Start background monitoring
export const startBackgroundMonitoring = async (fetchObservations, store) => {
  try {
    console.log("Starting background monitoring service...");
    
    // Store references to the fetch function and store
    if (typeof fetchObservations === 'function') {
      activeFetchFunction = fetchObservations;
      console.log("Fetch function registered");
    } else {
      console.warn("Invalid fetch function provided to background service");
      activeFetchFunction = null;
    }
    
    activeStore = store;
    
    // Save monitoring state to storage
    await AsyncStorage.setItem('background_monitoring_enabled', 'true');

    // Start the background task
    await BackgroundService.start(simpleBackgroundTask, backgroundOptions);
    
    console.log("Background monitoring service started");
    
    // Show initial notification
    await showBasicNotification();
    
    return true;
  } catch (error) {
    console.error('Failed to start background monitoring:', error);
    return false;
  }
};

// Stop background monitoring
export const stopBackgroundMonitoring = async () => {
  try {
    console.log("Stopping background monitoring service...");
    
    // Update storage
    await AsyncStorage.setItem('background_monitoring_enabled', 'false');
    
    // Stop background service
    await BackgroundService.stop();
    
    // Clear notifications
    await notifee.cancelAllNotifications();
    
    // Clear references
    activeFetchFunction = null;
    activeStore = null;
    
    console.log("Background monitoring service stopped");
    
    return true;
  } catch (error) {
    console.error('Failed to stop background monitoring:', error);
    return false;
  }
};

// Check if background monitoring is enabled
export const isBackgroundMonitoringEnabled = async () => {
  try {
    const isEnabled = await AsyncStorage.getItem('background_monitoring_enabled');
    return isEnabled === 'true';
  } catch (error) {
    console.error('Failed to check background monitoring status:', error);
    return false;
  }
};
