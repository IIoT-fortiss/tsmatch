/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Utility functions for aggregating and smoothing sensor data.
 * Includes location-based aggregation and exponential smoothing for stability in real-time monitoring.
 */

export const aggregateLocationData = (observations, sensorType = "", windowSize = 10000) => {
    if (!observations || observations.length === 0) {
      return { value: 0, timestamp: Date.now(), currentMin: null, currentMax: null, sensorCount: 0 };
    }
  
    const now = Date.now();
    const cutoff = now - windowSize;
    const recent = observations.filter(o => Number(o.timestamp) >= cutoff);
    const toProcess = recent.length > 0 ? recent : observations;
  
    const groups = {};
    toProcess.forEach(obs => {
      const id = obs.deviceId || "unknown";
      if (!groups[id]) groups[id] = [];
      const v = parseFloat(obs.value);
      if (!isNaN(v) && v !== 0) {
        groups[id].push({ value: v, timestamp: Number(obs.timestamp) });
      }
    });
  
    const deviceAverages = [];
    const currentVals = [];
  
    Object.values(groups).forEach(readings => {
      if (readings.length > 0) {
        const sum = readings.reduce((s,r)=>s+r.value,0);
        const avg = sum / readings.length;
        deviceAverages.push(avg);
        const latest = readings.reduce((a,b)=>b.timestamp>a.timestamp?b:a, readings[0]);
        currentVals.push(latest);
      }
    });
  
    if (deviceAverages.length === 0) {
      return { value: 0, timestamp: now, currentMin: null, currentMax: null, sensorCount: 0 };
    }
  
    let finalValue;
    const lower = sensorType.toLowerCase();
    if (lower.includes("temp") || lower.includes("humid")) {
      const sorted = [...deviceAverages].sort((a,b)=>a-b);
      finalValue = sorted[Math.floor(sorted.length/2)];
    } else {
      finalValue = deviceAverages.reduce((a,b)=>a+b,0)/deviceAverages.length;
    }
  
    let min = null, max = null;
    if (currentVals.length >= 2) {
      const vals = currentVals.map(c=>c.value);
      min = Math.min(...vals);
      max = Math.max(...vals);
      if (Math.abs(max-min) < 0.05) {
        min = null;
        max = null;
      }
    }
  
    return {
      value: parseFloat(finalValue.toFixed(2)),
      timestamp: now,
      currentMin: min!==null?parseFloat(min.toFixed(2)):null,
      currentMax: max!==null?parseFloat(max.toFixed(2)):null,
      sensorCount: deviceAverages.length
    };
  };
  
  /**
   * Exponential smoothing
   */
  export const applySmoothing = (currentValue, previousValue, sensorType = "") => {
    if (isNaN(currentValue)) return previousValue||0;
    if (isNaN(previousValue)) return currentValue;
    let alpha = 0.3;
    const lower = sensorType.toLowerCase();
    if (lower.includes("temp")) alpha = 0.2;
    if (lower.includes("humid")) alpha = 0.15;
    const pct = Math.abs((currentValue - previousValue)/previousValue);
    if (pct > 0.2) alpha *= 0.5;
    const sm = alpha*currentValue + (1-alpha)*previousValue;
    const finalSm = (sm + previousValue*3)/4;
    return parseFloat(finalSm.toFixed(1));
  };
  