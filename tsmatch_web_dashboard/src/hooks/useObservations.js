/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Web port of useObservations hook.
 * Changes from mobile version:
 *  - No AsyncStorage — uses StorageService.loadData/saveData (localStorage)
 *  - No BackgroundMonitoringService
 *  - No SpikeDetectionUtils
 *  - No underscore/lodash — native JS groupBy
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import AspectService from '../service/AspectService.js';
import StorageService from '../service/StorageService.js';

/**
 * Group array items by a key function.
 * @param {Array} arr
 * @param {Function} keyFn
 * @returns {Object}
 */
function groupBy(arr, keyFn) {
  return arr.reduce((acc, item) => {
    const key = keyFn(item);
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
}

/**
 * Validate and extract a numeric sensor value from various formats.
 * @param {any} value
 * @returns {number}
 */
function validateSensorValue(value) {
  if (typeof value === 'number' && !isNaN(value)) return value;

  if (value && typeof value === 'object') {
    const ndataFields = ['value', 'measurement', 'reading', 'sensorReading', 'observation', 'observationValue', 'sensorValue', 'data'];
    for (const field of ndataFields) {
      if (value[field] !== undefined) return validateSensorValue(value[field]);
    }
  }

  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    if (!isNaN(parsed)) return parsed;
    const matches = value.match(/[-+]?[0-9]*\.?[0-9]+/);
    if (matches) {
      const extracted = parseFloat(matches[0]);
      if (!isNaN(extracted)) return extracted;
    }
  }

  return 0;
}

/**
 * Derive unit string from featureOfInterest or unitOfMeasurement.
 */
function deriveUnit(featureOfInterest, unitOfMeasurement) {
  const f = (featureOfInterest || '').toLowerCase();
  if (f.includes('temp')) return '°C';
  if (f.includes('humid')) return '%';
  if (f.includes('press')) return 'hPa';
  if (f.includes('light')) return 'lux';
  if (f.includes('co2')) return 'ppm';
  if (f.includes('sound') || f.includes('noise')) return 'dB';
  return unitOfMeasurement || '';
}

/**
 * Format a location value (string or object) into a human-readable string.
 * Returns '' when location is missing or "unknown".
 */
function formatLocation(loc) {
  if (!loc || loc === 'unknown') return '';
  if (typeof loc === 'object') {
    const parts = [];
    if (loc.room && loc.room !== 'Unknown') parts.push(loc.room);
    if (loc.floor && loc.floor !== 'Unknown') parts.push(`Floor ${loc.floor}`);
    if (loc.building && loc.building.name && loc.building.name !== 'Unknown') parts.push(loc.building.name);
    return parts.join(', ') || JSON.stringify(loc);
  }
  return String(loc);
}

/**
 * Parse the groupBy key back into a display-friendly location string.
 * Keys are either plain strings or JSON.stringify'd objects.
 */
function parseLocKey(key) {
  if (!key || key === 'unknown') return '';
  try {
    const parsed = JSON.parse(key);
    if (parsed && typeof parsed === 'object') return formatLocation(parsed);
  } catch (_) {}
  return key !== 'unknown' ? key : '';
}

/**
 * Sort a list of observations.
 */
function sortListBy(method, list) {
  if (!list || list.length < 2) return list;
  const sortedList = [...list];
  if (method === 'lastUpdated') {
    sortedList.sort((a, b) => b.lastUpdate - a.lastUpdate);
  } else if (method === 'newest') {
    sortedList.sort((a, b) => b.createdAt - a.createdAt);
  } else if (method === 'type') {
    sortedList.sort((a, b) => {
      const cmp = (a.sensorType || '').toLowerCase().localeCompare((b.sensorType || '').toLowerCase());
      return cmp !== 0 ? cmp : b.lastUpdate - a.lastUpdate;
    });
  } else if (method === 'alphabetical') {
    sortedList.sort((a, b) =>
      (a.sensorType || '').toLowerCase().localeCompare((b.sensorType || '').toLowerCase())
    );
  }
  return sortedList;
}

/**
 * Custom hook for managing IoT sensor observations.
 *
 * @param {Array} rawObservationList - List of raw sensor observations from Redux
 * @param {Array} requestList - List of sensor monitoring requests from Redux
 * @returns {Object} Observation management utilities and state
 */
export default function useObservations(rawObservationList, requestList) {
  const [observations, setObservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeRanges, setTimeRanges] = useState({});
  const [visibleGraphs, setVisibleGraphs] = useState({});
  const [sortMethod, setSortMethod] = useState('lastUpdated');

  const minMaxTrackingRef = useRef({});
  const historicalDataRef = useRef({});
  const observationOrderRef = useRef([]);
  const sortMethodRef = useRef(sortMethod);

  useEffect(() => {
    sortMethodRef.current = sortMethod;
  }, [sortMethod]);

  // Load persisted data on mount
  useEffect(() => {
    const minMaxData = StorageService.loadData('observation_min_max_data');
    if (minMaxData) Object.assign(minMaxTrackingRef.current, minMaxData);

    const historicalDataLoaded = StorageService.loadData('observation_historical_data');
    if (historicalDataLoaded) Object.assign(historicalDataRef.current, historicalDataLoaded);

    const orderData = StorageService.loadData('observation_order');
    if (orderData) observationOrderRef.current = orderData;

    const visibilityData = StorageService.loadData('graph_visibility_state');
    if (visibilityData) setVisibleGraphs(visibilityData);

    setLoading(false);
  }, []);

  const processObservations = useCallback(() => {
    const validObservations = (rawObservationList || []).filter((obs) =>
      requestList.some((req) => req.uuid === obs.requestId)
    );

    const byReq = groupBy(validObservations, (o) => o.requestId || 'unknown');
    const newList = [];
    const minMaxTracking = minMaxTrackingRef.current;
    const historicalData = historicalDataRef.current;

    Object.entries(byReq).forEach(([reqId, obsArr]) => {
      const request = AspectService.findRequestById(reqId, requestList);
      if (!request) return;

      const byLoc = groupBy(obsArr, (o) =>
        typeof o.location === 'object'
          ? JSON.stringify(o.location)
          : String(o.location || 'unknown')
      );

      Object.entries(byLoc).forEach(([loc, readings]) => {
        const key = `${reqId}-${loc}`;
        readings.sort((a, b) => b.timestamp - a.timestamp);
        const latestReading = readings[0];
        if (!latestReading) return;

        // Prefer 'value'; fall back to 'results'/'result' only when 'value' is absent
        let rawValue;
        if (latestReading.value !== undefined && latestReading.value !== null) {
          rawValue = validateSensorValue(latestReading.value);
        } else {
          rawValue = validateSensorValue(latestReading.results ?? latestReading.result ?? 0);
        }

        let timestamp = latestReading.timestamp || Date.now();
        if (typeof timestamp !== 'number') timestamp = Date.now();

        if (!historicalData[key]) {
          historicalData[key] = { values: [], timestamps: [] };
        }

        // Only append when the timestamp is newer than the last stored point
        const lastStoredTs = historicalData[key].timestamps.length > 0
          ? historicalData[key].timestamps[historicalData[key].timestamps.length - 1]
          : -1;
        if (timestamp > lastStoredTs) {
          historicalData[key].values.push(rawValue);
          historicalData[key].timestamps.push(timestamp);
        }

        if (historicalData[key].values.length > 1000) {
          const cut = historicalData[key].values.length - 1000;
          historicalData[key].values.splice(0, cut);
          historicalData[key].timestamps.splice(0, cut);
        }

        if (!minMaxTracking[key]) {
          minMaxTracking[key] = { min: rawValue, max: rawValue };
        } else {
          minMaxTracking[key].min = Math.min(minMaxTracking[key].min, rawValue);
          minMaxTracking[key].max = Math.max(minMaxTracking[key].max, rawValue);
        }

        let currentMin = rawValue;
        let currentMax = rawValue;
        let sensorCount = 1;

        if (readings.length > 1) {
          const recentReadings = readings.filter(
            (r) => timestamp - r.timestamp < 300000
          );
          const distinctSensors = new Set();
          recentReadings.forEach((r) => {
            if (r.deviceId) distinctSensors.add(r.deviceId);
          });
          sensorCount = distinctSensors.size || 1;

          const recentValues = recentReadings.map((r) =>
            typeof r.results === 'number' ? r.results : parseFloat(r.results) || rawValue
          );
          if (recentValues.length > 0) {
            currentMin = Math.min(...recentValues);
            currentMax = Math.max(...recentValues);
          }
        }

        // Aggregated observations carry sensorCount from the aggregation engine.
        // Use it when it exceeds the distinct-deviceId count (aggregated entries lack deviceId).
        const reportedCount = readings.reduce((max, r) => Math.max(max, r.sensorCount || 0), 0);
        if (reportedCount > sensorCount) sensorCount = reportedCount;

        // Collect all sensor IDs that contributed to this observation group
        const sensorIdSet = new Set();
        readings.forEach((r) => {
          (r.sensorIds || []).forEach((id) => sensorIdSet.add(id));
          (r.sensor_list || []).forEach((id) => sensorIdSet.add(id));
          if (r.deviceId) sensorIdSet.add(r.deviceId);
        });
        const sensorIds = [...sensorIdSet];

        // Resolve a human-readable location; fall back to the request's own location
        const displayLoc = parseLocKey(loc) || (request.location && request.location !== 'unknown' ? request.location : '');
        const titleLoc = displayLoc.length > 20 ? displayLoc.slice(0, 17) + '…' : displayLoc;
        const title = titleLoc
          ? `${request.featureOfInterest}: ${titleLoc}`
          : (request.featureOfInterest || 'Sensor');

        newList.push({
          key,
          title,
          fullLocation: displayLoc,
          sensorType: request.featureOfInterest,
          requestId: reqId,
          location: loc,
          values: [...historicalData[key].values],
          timestamps: [...historicalData[key].timestamps],
          min: (minMaxTracking[key].min?.toFixed(1)) || '0.0',
          max: (minMaxTracking[key].max?.toFixed(1)) || '0.0',
          currently: rawValue,
          results: rawValue,
          currentMin: currentMin !== null ? currentMin.toFixed(1) : '0.0',
          currentMax: currentMax !== null ? currentMax.toFixed(1) : '0.0',
          sensorCount: sensorCount || 1,
          sensorIds,
          unit: deriveUnit(request.featureOfInterest, request.unitOfMeasurement),
          isAggregated: false,
          isConnected: true,
          lastUpdate: timestamp,
          createdAt: Date.now(),
        });
      });
    });

    // Maintain stable ordering
    // Placeholder cards for user requests that have no data yet
    const requestsWithData = new Set(newList.map((n) => n.requestId));
    requestList.forEach((req) => {
      if (req.isExternal || requestsWithData.has(req.uuid)) return;
      newList.push({
        key: `${req.uuid}-waiting`,
        title: req.featureOfInterest || 'Sensor',
        fullLocation: req.location || '—',
        sensorType: req.featureOfInterest || '',
        requestId: req.uuid,
        location: req.location || '—',
        values: [], timestamps: [],
        min: '—', max: '—',
        currently: null, results: null,
        currentMin: '—', currentMax: '—',
        sensorCount: 0,
        unit: deriveUnit(req.featureOfInterest, req.unitOfMeasurement),
        isAggregated: false, isConnected: false,
        lastUpdate: req.timestamp || Date.now(),
        createdAt: req.timestamp || Date.now(),
        isWaiting: true,
      });
    });

    const currentOrder = observationOrderRef.current;
    const currentOrderSet = new Set(currentOrder);
    const newMap = {};
    newList.forEach((obs) => { newMap[obs.key] = obs; });
    const existingKeys = currentOrder.filter((k) => newMap[k]);
    const newKeys = newList.map((obs) => obs.key).filter((k) => !currentOrderSet.has(k));
    const newOrder = [...existingKeys, ...newKeys];
    observationOrderRef.current = newOrder;

    const sortedList = newOrder.map((k) => newMap[k]).filter(Boolean);
    const finalList =
      sortMethodRef.current !== 'lastUpdated'
        ? sortListBy(sortMethodRef.current, sortedList)
        : sortedList;

    setObservations(finalList);
    setLoading(false);

    setVisibleGraphs((prev) => {
      const updated = { ...prev };
      finalList.forEach((obs) => {
        if (updated[obs.key] === undefined) updated[obs.key] = true;
      });
      return updated;
    });

    // Persist
    StorageService.saveData('observation_min_max_data', minMaxTrackingRef.current);
    StorageService.saveData('observation_historical_data', historicalDataRef.current);
    StorageService.saveData('observation_order', observationOrderRef.current);
  }, [rawObservationList, requestList]);

  // Re-process when observations change
  useEffect(() => {
    processObservations();
  }, [processObservations]);

  // Periodic refresh every 15 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      processObservations();
    }, 15000);
    return () => clearInterval(interval);
  }, [processObservations]);

  const toggleGraph = useCallback((key) => {
    setVisibleGraphs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      StorageService.saveData('graph_visibility_state', updated);
      return updated;
    });
  }, []);

  const changeTimeRange = useCallback((observationKey, range) => {
    setTimeRanges((prev) => ({ ...prev, [observationKey]: range }));
  }, []);

  const getVisibleDataPoints = useCallback(
    (key) => {
      const timeRange = timeRanges[key] || 'day';
      const hist = historicalDataRef.current[key];

      if (!hist || !hist.values?.length) {
        return { values: [0, 0], timestamps: [Date.now() - 60000, Date.now()] };
      }

      const values = Array.isArray(hist.values) ? hist.values : [];
      const timestamps = Array.isArray(hist.timestamps) ? hist.timestamps : [];

      // Filter valid
      const validIndices = [];
      for (let i = 0; i < values.length; i++) {
        if (!isNaN(values[i]) && timestamps[i] !== undefined) {
          validIndices.push(i);
        }
      }

      const filteredValues = validIndices.map((i) => values[i]);
      const filteredTimestamps = validIndices.map((i) => timestamps[i]);

      if (filteredValues.length < 2) {
        return { values: filteredValues.length ? filteredValues : [0, 0], timestamps: filteredTimestamps.length ? filteredTimestamps : [Date.now() - 60000, Date.now()] };
      }

      if (timeRange === 'all') {
        return { values: filteredValues, timestamps: filteredTimestamps };
      }

      const now = Date.now();
      let cutoff = now - 24 * 60 * 60 * 1000;
      if (timeRange === 'week') cutoff = now - 7 * 24 * 60 * 60 * 1000;
      if (timeRange === 'month') cutoff = now - 30 * 24 * 60 * 60 * 1000;
      if (timeRange === 'hour') cutoff = now - 60 * 60 * 1000;

      const inRange = filteredTimestamps
        .map((ts, i) => (ts >= cutoff ? i : -1))
        .filter((i) => i !== -1);

      if (inRange.length < 2) {
        return { values: filteredValues, timestamps: filteredTimestamps };
      }

      return {
        values: inRange.map((i) => filteredValues[i]),
        timestamps: inRange.map((i) => filteredTimestamps[i]),
      };
    },
    [timeRanges]
  );

  const changeSortMethod = useCallback((method) => {
    setSortMethod(method);
    setObservations((prev) => sortListBy(method, prev));
  }, []);

  const clearAllData = useCallback(() => {
    setLoading(true);
    StorageService.clearData('observation_min_max_data');
    StorageService.clearData('observation_historical_data');
    StorageService.clearData('observation_order');
    minMaxTrackingRef.current = {};
    historicalDataRef.current = {};
    observationOrderRef.current = [];
    setObservations([]);
    setLoading(false);
    return true;
  }, []);

  const refreshData = useCallback(() => {
    setLoading(true);
    processObservations();
    setLoading(false);
  }, [processObservations]);

  return {
    observations,
    loading,
    timeRanges,
    visibleGraphs,
    sortMethod,
    toggleGraph,
    changeTimeRange,
    changeSortMethod,
    clearAllData,
    getVisibleDataPoints,
    refreshData,
  };
}
