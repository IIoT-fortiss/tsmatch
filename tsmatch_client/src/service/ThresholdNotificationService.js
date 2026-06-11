/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Service for checking observation values against request thresholds
 * and triggering notifications when thresholds are exceeded.
 */

import { showNotification } from '../utils/NotificationUtils';

// Cooldown between notifications for the same request (ms) — 5 minutes
const NOTIFICATION_COOLDOWN_MS = 300000;

class ThresholdNotificationService {
  constructor() {
    this._history = [];
    this._lastNotified = {};
  }

  /**
   * Check if an observation's value exceeds the request threshold.
   * Fires a notification and stores the alert if exceeded.
   *
   * @param {Object} observation - Aggregated/raw observation object
   * @param {Object} request     - Service request containing threshold
   */
  checkThreshold(observation, request) {
    if (!observation || !request) { return; }

    const threshold = parseFloat(request.threshold);
    if (isNaN(threshold)) { return; }

    // Accept value from multiple possible fields
    const rawValue = observation.results ?? observation.currently ?? observation.value;
    if (rawValue == null) { return; }

    const value = parseFloat(rawValue);
    if (isNaN(value) || value <= threshold) { return; }

    const requestId = observation.requestId || request.uuid;
    const now = Date.now();

    // Cooldown: skip if we notified recently for this request
    if (this._lastNotified[requestId] && now - this._lastNotified[requestId] < NOTIFICATION_COOLDOWN_MS) {
      return;
    }
    this._lastNotified[requestId] = now;

    const sensorType = observation.sensorType || observation.featureOfInterest || request.featureOfInterest || 'Unknown';
    const location = observation.location || request.location || '';

    const alert = {
      requestId,
      sensorType,
      featureOfInterest: sensorType,
      value,
      threshold,
      location,
      timestamp: observation.timestamp || now,
    };

    this._history.push(alert);

    showNotification(
      `Threshold exceeded: ${sensorType}`,
      `Value ${value.toFixed(2)} exceeded threshold ${threshold}${location ? ` at ${location}` : ''}`
    ).catch(() => {});
  }

  /**
   * Returns all stored threshold alerts, newest first.
   * @returns {Array}
   */
  getThresholdHistory() {
    return [...this._history].sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Delete a specific alert by requestId and timestamp.
   * @param {string} requestId
   * @param {number} timestamp
   */
  deleteThresholdAlert(requestId, timestamp) {
    this._history = this._history.filter(
      a => !(a.requestId === requestId && a.timestamp === timestamp)
    );
  }

  /**
   * Clear all stored threshold alerts.
   */
  clearThresholdAlerts() {
    this._history = [];
  }
}

export default new ThresholdNotificationService();
