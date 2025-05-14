/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: Notification service managing local push notifications, permission handling,
 *              and background monitoring updates for sensor data.
 */

import PushNotification from 'react-native-push-notification';
import { Platform, PermissionsAndroid, AppState } from 'react-native';
import BackgroundMonitoringService from './BackgroundMonitoringService';

class NotificationService {
  constructor() {
    this.configure();
    this.lastNotificationId = null;
    this.appState = AppState.currentState;

    // Listen for app state changes
    AppState.addEventListener('change', this.handleAppStateChange);
  }

  configure = () => {
    // Configure the notification channel for Android
    PushNotification.createChannel(
      {
        channelId: 'sensor-monitoring-channel',
        channelName: 'Sensor Monitoring',
        channelDescription: 'Notifications for sensor data monitoring',
        playSound: false,
        importance: 3, // HIGH importance
        vibrate: false,
      },
      () => console.log('Channel created')
    );

    // Configure general notification settings
    PushNotification.configure({
      onRegister: function (token) {
        console.log('TOKEN:', token);
      },
      onNotification: function (notification) {
        console.log('NOTIFICATION:', notification);
        notification.finish();
      },
      permissions: {
        alert: true,
        badge: true,
        sound: true,
      },
      popInitialNotification: true,
      requestPermissions: Platform.OS === 'ios',
    });
    
    // Request notification permissions for Android 13+
    this.requestNotificationPermission();
  };

  // Request notification permission for Android 13+
  requestNotificationPermission = async () => {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          {
            title: 'Notification Permission',
            message: 'This app needs notification permission to show sensor data updates.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        if (granted === PermissionsAndroid.RESULTS.GRANTED) {
          console.log('Notification permission granted');
          return true;
        } else {
          console.log('Notification permission denied');
          return false;
        }
      } catch (err) {
        console.warn('Error requesting notification permission:', err);
        return false;
      }
    }
    return true; // Permission not needed for older Android versions
  };

  handleAppStateChange = (nextAppState) => {
    // When app moves to background, start background monitoring if enabled
    if (this.appState === 'active' && nextAppState.match(/inactive|background/)) {
      this.startBackgroundMonitoring();
    }
    // When app comes to foreground, stop background timer and use regular updates
    else if (this.appState.match(/inactive|background/) && nextAppState === 'active') {
      // Nothing to do here, standard updates will take over
    }
    this.appState = nextAppState;
  };

  startBackgroundMonitoring = async () => {
    // Only proceed if background monitoring is enabled
    if (BackgroundMonitoringService.isEnabled()) {
      // Start background task to periodically update notifications
      // This logic uses the existing service's functionality but ensures
      // it happens in the background
      setTimeout(this.updateBackgroundNotifications, 30000); // First update after 30s
    }
  };

  updateBackgroundNotifications = async () => {
    if (BackgroundMonitoringService.isEnabled() && 
        BackgroundMonitoringService.isDetailedNotificationsEnabled()) {
      
      // Force an update of notifications with existing data
      await BackgroundMonitoringService.updateNotificationsForObservations(
        BackgroundMonitoringService.lastObservations
      );
      
      // Continue the cycle if app is still in background and monitoring is enabled
      if (AppState.currentState !== 'active' && BackgroundMonitoringService.isEnabled()) {
        setTimeout(this.updateBackgroundNotifications, 30000); // Update every 30s
      }
    }
  };

  // Create or update the persistent notification
  showMonitoringNotification = async (data) => {
    // First ensure we have notification permission
    const hasPermission = await this.requestNotificationPermission();
    if (!hasPermission && Platform.OS === 'android' && Platform.Version >= 33) {
      console.log('Cannot show notification - permission denied');
      return;
    }

    // Cancel previous notification if it exists
    if (this.lastNotificationId) {
      PushNotification.cancelLocalNotification(this.lastNotificationId);
    }

    // Default message if no data is provided
    let message = 'Monitoring sensor data in the background';
    let subText = '';
    
    // If we have sensor data, create a more informative message
    if (data && data.title && data.value !== undefined && data.unit) {
      message = `${data.title}: ${data.value}${data.unit}`;
      if (data.min !== undefined && data.max !== undefined) {
        subText = `Min: ${data.min}${data.unit} | Max: ${data.max}${data.unit}`;
      }
    }

    const id = Date.now().toString();
    
    try {
      PushNotification.localNotification({
        id: id,
        channelId: 'sensor-monitoring-channel',
        title: 'Sensor Monitoring Active',
        message: message,
        subText: subText,
        ongoing: true,
        autoCancel: false,
        largeIcon: "ic_launcher",
        smallIcon: "ic_notification", // Using the PNG icon
        color: "#0070e0",
        vibrate: false,
        vibration: 0,
        priority: "high",
        visibility: "public",
        importance: "high",
        allowWhileIdle: true,
        ignoreInForeground: false,
      });
      
      console.log('Notification displayed successfully');
      this.lastNotificationId = id;
    } catch (error) {
      console.error('Error displaying notification:', error);
    }
  };

  // Remove the persistent notification
  hideMonitoringNotification = () => {
    if (this.lastNotificationId) {
      PushNotification.cancelLocalNotification(this.lastNotificationId);
      this.lastNotificationId = null;
    }
  };
}

export default new NotificationService();
