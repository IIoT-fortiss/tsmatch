/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 *
 * Utility functions for aggregating and smoothing sensor data.
 * Includes location-based aggregation and exponential smoothing for stability in real-time monitoring.
 * Now supports simple time-window averaging as an alternative aggregation method.
 */

export const aggregateLocationData = (observations, sensorType = "", windowSize = 10000, method = "sophisticated") => {
    if (!observations || observations.length === 0) {
      return { value: 0, timestamp: Date.now(), currentMin: null, currentMax: null, sensorCount: 0 };
    }
  
    const now = Date.now();
    const cutoff = now - windowSize;
    const recent = observations.filter(o => Number(o.timestamp) >= cutoff);
    const toProcess = recent.length > 0 ? recent : observations;
    
    // Get the request ID once here to ensure consistency
    const currentRequestId = observations[0]?.requestId || '';
    
    // Simple time-window averaging approach
    if (method === "simple") {
      // Create a dedicated map to track unique sensors by deviceId
      const deviceMap = new Map();
      
      // Process only observations with matching requestId
      const matchingObservations = toProcess.filter(obs => 
        obs.requestId && obs.requestId === currentRequestId
      );
  
      // Count unique devices from matching observations
      matchingObservations.forEach(obs => {
        if (obs.deviceId) {
          deviceMap.set(obs.deviceId, true);
        }
      });
      
      // Calculate values only from matching observations
      const values = matchingObservations
        .map(obs => parseFloat(obs.value))
        .filter(value => !isNaN(value) && value !== 0);
        
      if (values.length === 0) {
        return { value: 0, timestamp: now, currentMin: null, currentMax: null, sensorCount: 0 };
      }
      
      // Calculate simple average of all values in the time window
      const sum = values.reduce((total, val) => total + val, 0);
      const average = sum / values.length;
      
      // Calculate min/max if there are at least 2 values
      let min = null, max = null;
      if (values.length >= 2) {
        min = Math.min(...values);
        max = Math.max(...values);
        if (Math.abs(max - min) < 0.05) {
          min = null;
          max = null;
        }
      }
      
      // Use the exact count from our dedicated device map
      const sensorCount = deviceMap.size > 0 ? deviceMap.size : values.length;
      
      return {
        value: parseFloat(average.toFixed(2)),
        timestamp: now,
        currentMin: min !== null ? parseFloat(min.toFixed(2)) : null,
        currentMax: max !== null ? parseFloat(max.toFixed(2)) : null,
        sensorCount: sensorCount,
        isAggregated: true  // Always mark as aggregated
      };
    }
    
    // For sophisticated method:
    // 1. Create a map ONLY for current request deviceIds 
    const deviceMap = new Map();
    const deviceSignatures = new Set(); // Track unique device signatures
    
    // 2. First filter observations by request ID
    const requestObservations = toProcess.filter(obs => 
      obs.requestId && obs.requestId === currentRequestId
    );
    
    // 3. Now group these filtered observations
    const groups = {};
    
    requestObservations.forEach(obs => {
      // Only track devices from the filtered observations
      if (obs.deviceId) {
        deviceMap.set(obs.deviceId, true);
      } else if (obs.signature) {
        // Use device signature as alternative ID if available
        deviceSignatures.add(obs.signature);
      }
      
      const id = obs.deviceId || obs.signature || "unknown";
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
  
    // Use our filtered deviceMap for counting, add signatures, and ensure we don't count "unknown" multiple times
    const hasUnknown = groups["unknown"] ? 1 : 0;
    const finalSensorCount = deviceMap.size + deviceSignatures.size + 
      (hasUnknown && deviceMap.size === 0 && deviceSignatures.size === 0 ? 1 : 0);
    
    return {
      value: parseFloat(finalValue.toFixed(2)),
      timestamp: now,
      currentMin: min!==null?parseFloat(min.toFixed(2)):null,
      currentMax: max!==null?parseFloat(max.toFixed(2)):null,
      sensorCount: finalSensorCount,
      isAggregated: true  // Always mark as aggregated
    };
  };
  
  /**
   * Exponential smoothing
   */
  export const applySmoothing = (currentValue, previousValue, sensorType = "") => {
    if (isNaN(currentValue)) return previousValue || 0;
    if (isNaN(previousValue)) return currentValue;
    let alpha = 0.3;
    const lower = sensorType.toLowerCase();
    if (lower.includes("temp")) alpha = 0.2;
    if (lower.includes("humid")) alpha = 0.15;
    const pct = Math.abs((currentValue - previousValue)/previousValue);
    if (pct > 0.2) alpha *= 0.5;
    const sm = alpha*currentValue + (1-alpha)*previousValue;
    const finalSm = (sm + previousValue*3)/4;
    // Return as number, not string:
    return finalSm; // CHANGED: was parseFloat(finalSm.toFixed(1))
}
