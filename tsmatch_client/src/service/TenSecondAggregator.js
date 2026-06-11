/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Buffers incoming observations per request over a 10-second window
 * before dispatching aggregated results. Used by RequestService for cleanup on
 * request deletion.
 */

class TenSecondAggregator {
  constructor() {
    this.buffers = {};
  }

  /**
   * Add an observation to the buffer for the given requestId.
   * @param {string} requestId
   * @param {Object} observation
   * @param {Function} onFlush - called with the buffered observations when the window expires
   */
  buffer(requestId, observation, onFlush) {
    if (!this.buffers[requestId]) {
      this.buffers[requestId] = {
        observations: [],
        timer: setTimeout(() => {
          const obs = this.buffers[requestId]?.observations || [];
          delete this.buffers[requestId];
          if (onFlush && obs.length > 0) { onFlush(obs); }
        }, 10000),
      };
    }
    this.buffers[requestId].observations.push(observation);
  }

  /**
   * Clean up all buffered data for a request (called on deletion).
   * @param {string} requestId
   */
  cleanupRequest(requestId) {
    if (this.buffers[requestId]) {
      clearTimeout(this.buffers[requestId].timer);
      delete this.buffers[requestId];
    }
  }

  /**
   * Clean up all buffers.
   */
  cleanupAll() {
    Object.keys(this.buffers).forEach(id => this.cleanupRequest(id));
  }
}

export default new TenSecondAggregator();
