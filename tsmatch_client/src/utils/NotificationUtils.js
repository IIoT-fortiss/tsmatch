/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Notification utility using Notifee for Android. Supports channel setup, 
 * persistent updates, silent refreshes, and user interaction tracking.
 */

import notifee, { AndroidImportance, AndroidVisibility, AndroidStyle, AndroidCategory, EventType } from '@notifee/react-native';

// Track notification IDs that have been shown at least once
const shownNotifications = new Set();

// Track which notification IDs have been displayed already
const existingNotificationIds = new Set();

// Minimum delay between notification updates to prevent alerts
const UPDATE_DELAY_MS = 500;

// Add a background event handler for notifee
notifee.onBackgroundEvent(async ({ type, detail }) => {
  // Handle background events
  if (type === EventType.PRESS) {
    console.log('User pressed notification in background', detail.notification);
  }
});

export const setupNotificationChannels = async () => {
  // Create the main channel
  await notifee.createChannel({
    id: 'default',
    name: 'Default Channel',
    importance: AndroidImportance.HIGH,
  });
  
  // Increase importance to DEFAULT instead of LOW/MIN
  await notifee.createChannel({
    id: 'sensor-monitoring-channel',
    name: 'Sensor Monitoring',
    description: 'Notifications for background sensor monitoring',
    importance: AndroidImportance.DEFAULT, // Increased from LOW/MIN
    visibility: AndroidVisibility.PUBLIC,
    sound: '', // No sound but will still show in status bar
    vibration: false,
    lights: false,
  });

  // Enhance the silent update channel to make it truly silent
  await notifee.createChannel({
    id: 'silent-updates-channel',
    name: 'Silent Updates',
    description: 'Silent updates to existing notifications',
    importance: AndroidImportance.MIN,
    visibility: AndroidVisibility.PUBLIC,
    sound: '',
    vibration: false,
    lights: false,
    badge: false,
    bypassDnd: false, // Don't bypass Do Not Disturb
  });
};

// This will show a push notification that appears on screen
export const showNotification = async (title, body, channelId = 'default') => {
  try {
    // Generate a random ID to ensure it shows as a new notification each time
    const notificationId = `temp_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    
    await notifee.displayNotification({
      id: notificationId,
      title,
      body,
      android: {
        channelId,
        smallIcon: '@mipmap/ic_launcher',
        pressAction: {
          id: 'default',
        },
      },
    });
    return true;
  } catch (error) {
    console.error('Error showing notification:', error);
    return false;
  }
};

// Improved function to prevent push alerts during updates
export const createOrUpdatePersistentNotification = async (
  id, 
  title, 
  body, 
  channelId = 'sensor-monitoring-channel',
  expandable = false
) => {
  try {
    // Check if this notification already exists
    const isUpdate = existingNotificationIds.has(id);
    
    if (isUpdate) {
      // For existing notifications, use a more robust three-step update approach
      
      // Step 1: Get existing notification to ensure we're updating, not creating new
      const notifications = await notifee.getDisplayedNotifications();
      const existingNotification = notifications.find(n => n.id === id);
      
      if (!existingNotification) {
        // If notification doesn't exist anymore, reset our tracking
        existingNotificationIds.delete(id);
      } else {
        // Step 2: First update ONLY the text content using silent-updates-channel
        await notifee.displayNotification({
          id,
          title,
          body,
          android: {
            channelId: 'silent-updates-channel', // Use the silent channel for updates
            importance: AndroidImportance.MIN,
            onlyAlertOnce: true,
            showTimestamp: false, // Don't update timestamp on first pass
            autoCancel: false,
            ongoing: true,
          }
        });
        
        // Step 3: Wait a moment, then update with all properties
        await new Promise(resolve => setTimeout(resolve, UPDATE_DELAY_MS));
        
        await notifee.displayNotification({
          id,
          title,
          body,
          android: {
            channelId: 'silent-updates-channel', // Keep using silent channel
            onlyAlertOnce: true,
            autoCancel: false,
            ongoing: true,
            importance: AndroidImportance.MIN,
            showTimestamp: true,
            // Add style for expandable content
            ...(expandable ? {
              style: {
                type: AndroidStyle.BIGTEXT,
                text: body
              }
            } : {})
          }
        });
        return true;
      }
    }
    
    // For new notifications or ones that disappeared
    await notifee.displayNotification({
      id,
      title,
      body,
      android: {
        channelId, // Use the provided channel for new notifications
        smallIcon: '@mipmap/ic_launcher',
        ongoing: true,
        autoCancel: false,
        onlyAlertOnce: true,
        showTimestamp: true,
        importance: AndroidImportance.DEFAULT, // Default importance for visibility
        // Make it expandable if requested
        ...(expandable ? {
          style: {
            type: AndroidStyle.BIGTEXT,
            text: body
          }
        } : {})
      }
    });
    
    // Mark as existing for future updates
    existingNotificationIds.add(id);
    return true;
  } catch (error) {
    console.error('Error creating/updating persistent notification:', error);
    return false;
  }
};

export const cancelNotification = async (notificationId) => {
  try {
    await notifee.cancelNotification(notificationId);
    return true;
  } catch (error) {
    console.error('Error canceling notification:', error);
    return false;
  }
};

export const cancelAllSensorNotifications = async () => {
  try {
    const notifications = await notifee.getDisplayedNotifications();
    const sensorNotifications = notifications.filter(
      notification => notification.android?.channelId === 'sensor-monitoring-channel'
    );
    
    for (const notification of sensorNotifications) {
      await notifee.cancelNotification(notification.id);
    }
    
    return true;
  } catch (error) {
    console.error('Error canceling all sensor notifications:', error);
    return false;
  }
};
