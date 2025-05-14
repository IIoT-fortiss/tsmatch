/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: Service for aggregating sensor observations at room, floor, or building level,
 * including timestamp normalization, average calculation, and location formatting.
 */

import _ from 'underscore';

class DataAggregationService {
  /**
   * Aggregates values from multiple sensors based on location type
   * 
   * @param {Array} observations - Array of observation objects
   * @param {String} locationType - 'room', 'floor', or 'building'
   * @returns {Array} - Array of aggregated observations with timestamps
   */
  aggregateObservationsByLocation(observations, locationType) {
    if (!observations || observations.length === 0) {
      return [];
    }
    
    // Round timestamps to nearest second to better group readings
    const observationsWithRoundedTime = observations.map(obs => {
      const timestamp = Number(obs.timestamp);
      
      // Check if timestamp is valid
      if (isNaN(timestamp)) {
        const now = Date.now();
        console.log(`Fixed invalid timestamp in observation ${obs.id}, using current time`);
        return {
          ...obs,
          originalTimestamp: timestamp,
          timestamp: now,
        };
      }
      
      // Round to the nearest second
      const roundedTimestamp = Math.floor(timestamp / 1000) * 1000;
      
      return {
        ...obs,
        originalTimestamp: timestamp,
        timestamp: roundedTimestamp,
      };
    });
    
    // Group observations by timestamp
    const groupedByTimestamp = _.groupBy(observationsWithRoundedTime, obs => obs.timestamp);
    
    // Calculate aggregated values for each timestamp
    const aggregatedData = Object.keys(groupedByTimestamp).map(timestamp => {
      const values = groupedByTimestamp[timestamp]
        .map(obs => parseFloat(obs.value))
        .filter(val => !isNaN(val));
      
      if (values.length === 0) {
        return null;
      }
      
      // Calculate aggregated value (average)
      const sum = values.reduce((total, val) => total + val, 0);
      const average = sum / values.length;
      
      // Create aggregated observation
      return {
        timestamp: parseInt(timestamp),
        value: average.toFixed(1),
        isAggregated: true,
        locationType: locationType,
        sensorCount: values.length
      };
    }).filter(item => item !== null);
    
    // Sort by timestamp
    return aggregatedData.sort((a, b) => a.timestamp - b.timestamp);
  }
  
  /**
   * Determines if a given location type needs aggregation
   */
  needsAggregation(locationType) {
    if (!locationType) return false;
    const type = locationType.toLowerCase();
    return type === 'room' || type === 'floor' || type === 'building';
  }
  
  /**
   * Formats the location name for display
   */
  formatLocationName(location, type) {
    if (!location) return type || 'Location';
    
    // Handle location objects
    if (typeof location === 'object') {
      return location.name || location.value || `${type || 'Location'} ${location.id || ''}`;
    }
    
    // Handle location strings
    const locStr = location.toString();
    if (locStr.includes('-')) {
      const parts = locStr.split('-');
      return parts.length > 1 ? parts[1] : parts[0];
    }
    
    return locStr;
  }
}

// Create singleton
const dataAggregationService = new DataAggregationService();
export default dataAggregationService;
