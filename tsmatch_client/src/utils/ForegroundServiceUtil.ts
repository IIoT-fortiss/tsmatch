/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Provides a singleton utility for managing Android foreground services in React Native.
 * Ensures safe startup, shutdown, and notification updates with fallback shims when native
 * modules are unavailable or unsupported.
 */

import { NativeModules, Platform } from 'react-native';

// Fix the NativeEventEmitter implementation
const ForegroundServiceModule = NativeModules.ForegroundService || {
  startService: () => Promise.resolve(),
  stopService: () => Promise.resolve(),
  updateNotification: () => Promise.resolve()
};

// Fix: Don't use NativeEventEmitter directly if the module doesn't support it
class ForegroundServiceUtil {
  private static instance: ForegroundServiceUtil;
  private isServiceRunning: boolean = false;

  private constructor() {
    // Private constructor for singleton
  }

  public static getInstance(): ForegroundServiceUtil {
    if (!ForegroundServiceUtil.instance) {
      ForegroundServiceUtil.instance = new ForegroundServiceUtil();
    }
    return ForegroundServiceUtil.instance;
  }

  public async startService(notificationConfig: any = {}): Promise<void> {
    try {
      if (Platform.OS !== 'android') {
        console.log('Foreground service is only available on Android');
        return;
      }

      const config = {
        id: 1000,
        title: 'App Running in Background',
        message: 'Keeping sensors active',
        ...notificationConfig
      };

      await ForegroundServiceModule.startService(config);
      this.isServiceRunning = true;
      console.log('Foreground service started');
    } catch (error) {
      console.error('Failed to start foreground service:', error);
    }
  }

  public async stopService(): Promise<void> {
    try {
      if (Platform.OS !== 'android' || !this.isServiceRunning) {
        return;
      }

      await ForegroundServiceModule.stopService();
      this.isServiceRunning = false;
      console.log('Foreground service stopped');
    } catch (error) {
      console.error('Failed to stop foreground service:', error);
    }
  }

  public async updateNotification(config: any): Promise<void> {
    try {
      if (Platform.OS !== 'android' || !this.isServiceRunning) {
        return;
      }

      await ForegroundServiceModule.updateNotification(config);
      console.log('Foreground notification updated');
    } catch (error) {
      console.error('Failed to update notification:', error);
    }
  }

  public isRunning(): boolean {
    return this.isServiceRunning;
  }
}

export default ForegroundServiceUtil.getInstance();
