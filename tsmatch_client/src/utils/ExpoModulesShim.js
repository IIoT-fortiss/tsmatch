/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Provides a lightweight shim for Expo's EventEmitter to ensure compatibility
 * in projects that do not use the full Expo SDK. Prevents runtime errors when
 * referencing ExpoModulesCoreEventEmitter or related modules.
 */

class SimpleEventEmitter {
  constructor() {
    this.events = {};
  }
  
  addListener(eventName, fn) {
    this.events[eventName] = this.events[eventName] || [];
    this.events[eventName].push(fn);
    return {
      remove: () => {
        this.removeListener(eventName, fn);
      }
    };
  }
  
  removeListener(eventName, fn) {
    if (this.events[eventName]) {
      this.events[eventName] = this.events[eventName].filter(listener => listener !== fn);
    }
  }
  
  removeAllListeners(eventName) {
    if (eventName && this.events[eventName]) {
      this.events[eventName] = [];
    } else {
      this.events = {};
    }
  }
  
  emit(eventName, ...args) {
    if (this.events[eventName]) {
      this.events[eventName].forEach(fn => fn(...args));
    }
  }
}

export const initializeExpoShim = () => {
  if (!global.ExpoModulesCoreEventEmitter) {
    global.ExpoModulesCoreEventEmitter = new SimpleEventEmitter();
  }
  
  // Also fix other common Expo-related globals
  if (!global._expo) {
    global._expo = {};
  }
  
  if (!global._expo.modules) {
    global._expo.modules = {};
  }
  
  if (!global._expo.modules.EventEmitter) {
    global._expo.modules.EventEmitter = global.ExpoModulesCoreEventEmitter;
  }
  
  console.log("Expo modules successfully shimmed");
};

// Export the EventEmitter class in case it's needed elsewhere
export default SimpleEventEmitter;
