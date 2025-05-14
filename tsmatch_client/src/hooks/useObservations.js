/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: Hook for processing, aggregating, visualizing, and managing IoT sensor observations,
 * including background updates, spike detection, persistence, and real-time graph toggling.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import _ from 'underscore';
import AspectService from '../service/AspectService';
import {
  detectSpike,
  logSpike,
  getSpikes,
  clearSpikes
} from '../utils/SpikeDetectionUtils';
import BackgroundMonitoringService from '../service/BackgroundMonitoringService';
import { lttb } from '../utils/lttb';
import StorageService from '../services/StorageService';
import {
  aggregateLocationData,
  applySmoothing
} from '../utils/DataAggregationUtils';

/**
 * Custom hook for handling IoT sensor observations
 * 
 * @param {Array} rawObservationList - List of raw observations from sensors
 * @param {Array} requestList - List of sensor requests/configurations
 * @returns {Object} - Object containing observation data and manipulation methods
 */
export default function useObservations(rawObservationList, requestList) {
  // State definitions for observation data management
  const [observations, setObservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeRanges, setTimeRanges] = useState({});
  const [visibleGraphs, setVisibleGraphs] = useState({});
  const [sortMethod, setSortMethod] = useState("lastUpdated");
  const [spikesData, setSpikesData] = useState({ observation: null, spikes: [] });
  const [spikesLoading, setSpikesLoading] = useState(false);
  const [minMaxTracking, setMinMaxTracking] = useState({});
  const [historicalData, setHistoricalData] = useState({});
  const [observationHistory, setObservationHistory] = useState({});
  const [observationOrder, setObservationOrder] = useState([]);
  
  // Refresh mechanism
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [shouldClearData, setShouldClearData] = useState(false);

  const maxPointsPerView = 200;

  /*** Init ***/
  useEffect(() => {
    (async () => {
      await loadPersistedData();
      await loadVisibilityState();
      checkBackgroundMonitoringStatus();
      processObservations(true);
    })();

    const iv = setInterval(() => {
      processObservations(true);
      if (sortMethod !== 'lastUpdated') applySorting();
    }, 15000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!rawObservationList?.length) {
      setLoading(false);
      return;
    }

    const cnt = rawObservationList?.length || 0;
    processObservations(false);
  }, [rawObservationList]);

  /*** Core Processing Logic ***/
  /**
   * Main observation processing function
   * Handles data aggregation, smoothing, downsampling and spike detection
   * 
   * @param {boolean} force - Whether to force processing regardless of data freshness
   */
  const processObservations = useCallback((force) => {
    if (!rawObservationList?.length) {
      setLoading(false);
      return;
    }

    const byReq = _.groupBy(rawObservationList, o => o.requestId || 'unknown');
    const newList = [];

    Object.entries(byReq).forEach(([reqId, obsArr]) => {
      const request = AspectService.findRequestById(reqId, requestList);
      if (!request) return;

      const byLoc = _.groupBy(obsArr, o =>
        typeof o.location === 'object'
          ? JSON.stringify(o.location)
          : String(o.location || 'unknown')
      );

      Object.entries(byLoc).forEach(([loc, readings]) => {
        const key = `${reqId}-${loc}`;
        const agg = aggregateLocationData(readings, request.featureOfInterest, 10000);

        if (!historicalData[key]) {
          historicalData[key] = { values: [], timestamps: [] };
        }

        const prev = historicalData[key].values.slice(-1)[0] ?? agg.value;
        const sm = applySmoothing(agg.value, prev, request.featureOfInterest);

        historicalData[key].values.push(sm);
        historicalData[key].timestamps.push(agg.timestamp);

        if (historicalData[key].values.length > 1000) {
          const cut = historicalData[key].values.length - 1000;
          historicalData[key].values.splice(0, cut);
          historicalData[key].timestamps.splice(0, cut);
        }

        // Downsample
        const pts = historicalData[key].timestamps.map((t,i)=>({ x:t, y:historicalData[key].values[i] }));
        const sampled = lttb(pts, maxPointsPerView);
        historicalData[key].timestamps = sampled.map(p=>p.x);
        historicalData[key].values = sampled.map(p=>p.y);

        // min/max
        if (!minMaxTracking[key]) {
          minMaxTracking[key] = { min: sm, max: sm };
        } else {
          minMaxTracking[key].min = Math.min(minMaxTracking[key].min, sm);
          minMaxTracking[key].max = Math.max(minMaxTracking[key].max, sm);
        }

        // build obs object
        newList.push({
          key,
          title: `${request.featureOfInterest}: ${loc.length>20?loc.slice(0,17)+'…':loc}`,
          fullLocation: loc,
          sensorType: request.featureOfInterest,
          values: historicalData[key].values,
          timestamps: historicalData[key].timestamps,
          min: minMaxTracking[key].min.toFixed(1),
          max: minMaxTracking[key].max.toFixed(1),
          currently: sm.toString(),
          currentMin: agg.currentMin !== null ? agg.currentMin.toFixed(1) : null,
          currentMax: agg.currentMax !== null ? agg.currentMax.toFixed(1) : null,
          sensorCount: agg.sensorCount || 0,
          unit: (() => {
            const f = request.featureOfInterest.toLowerCase();
            if (f.includes('temp')) return '°C';
            if (f.includes('humid')) return '%';
            if (f.includes('press')) return 'hPa';
            if (f.includes('light')) return 'lux';
            return request.unitOfMeasurement||'';
          })(),
          isAggregated: agg.sensorCount > 1,
          locationType: request.locationType || "device",
          isConnected: true,
          lastUpdate: agg.timestamp,
          isAveraged: agg.sensorCount > 1,
          isSmoothed: true,
          createdAt: Date.now()
        });

        // spike
        const spike = detectSpike(
          { value: sm, timestamp: agg.timestamp },
          historicalData[key].timestamps.map((t,i)=>({ value: historicalData[key].values[i], timestamp: t })),
          request.featureOfInterest
        );
        if (spike) logSpike(key, spike);
      });
    });

    // preserve & apply order + sorting
    const { sortedList, newOrder } = maintainObservationOrder(observations, newList);
    const finalList = sortMethod !== 'lastUpdated'
      ? sortListBy(sortMethod, sortedList)
      : sortedList;

    setObservations(finalList);
    setObservationOrder(newOrder);
    setVisibleGraphs(prev => {
      const v = { ...prev };
      finalList.forEach((_, i) => v[i] = v[i] ?? true);
      return v;
    });
    setLoading(false);

    savePersistedData();
    updateSensorNotifications(finalList);

  }, [rawObservationList, requestList, sortMethod]);

  // Helper functions that were omitted for brevity
  const maintainObservationOrder = (currentList, newList) => {
    // Create maps for quick lookup
    const currentMap = {};
    currentList.forEach(obs => {
      currentMap[obs.key] = obs;
    });
    
    const newMap = {};
    newList.forEach(obs => {
      newMap[obs.key] = obs;
    });
    
    // Get the current order from state or derive from the current list
    const currentOrder = observationOrder.length > 0 
      ? [...observationOrder] 
      : currentList.map(obs => obs.key);
    
    // Find keys that exist in both current and new lists
    const existingKeys = currentOrder.filter(key => newMap[key]);
    
    // Find keys that are only in the new list
    const newKeys = newList
      .map(obs => obs.key)
      .filter(key => !currentMap[key]);
    
    // Combine existing keys (in their current order) with new keys
    const newOrder = [...existingKeys, ...newKeys];
    
    // Create the sorted list based on the new order
    const sortedList = newOrder.map(key => newMap[key]).filter(Boolean);
    
    return { sortedList, newOrder };
  };

  const sortListBy = (method, list) => {
    if (!list || list.length < 2) return list;
    let sortedList = [...list];
    
    if (method === "lastUpdated") {
      sortedList.sort((a, b) => b.lastUpdate - a.lastUpdate);
    } else if (method === "newest") {
      sortedList.sort((a, b) => b.createdAt - a.createdAt);
    } else if (method === "type") {
      sortedList.sort((a, b) => {
        const typeA = (a.sensorType || "").toLowerCase();
        const typeB = (b.sensorType || "").toLowerCase();
        const cmp = typeA.localeCompare(typeB);
        if (cmp === 0) return b.lastUpdate - a.lastUpdate;
        return cmp;
      });
    } else if (method === "alphabetical") {
      sortedList.sort((a, b) => {
        const typeA = (a.sensorType || "").toLowerCase();
        const typeB = (b.sensorType || "").toLowerCase();
        return typeA.localeCompare(typeB);
      });
    }
    
    return sortedList;
  };

  const applySorting = () => {
    setObservations(prev => sortListBy(sortMethod, prev));
  };

  const changeSortMethod = (method) => {
    setSortMethod(method);
    setObservations(prev => sortListBy(method, prev));
  };

  const loadPersistedData = async () => {
    try {
      const minMaxData = await StorageService.loadData("observation_min_max_data");
      if (minMaxData) Object.assign(minMaxTracking, minMaxData);
      
      const historicalDataLoaded = await StorageService.loadData("observation_historical_data");
      if (historicalDataLoaded) Object.assign(historicalData, historicalDataLoaded);
      
      const orderData = await StorageService.loadData("observation_order");
      if (orderData) setObservationOrder(orderData);
      
      console.log("Loaded persisted data:", 
        "minMax entries:", Object.keys(minMaxTracking).length,
        "historicalData entries:", Object.keys(historicalData).length
      );
    } catch (error) {
      console.error("Error loading persisted data:", error);
    }
  };

  const loadVisibilityState = async () => {
    try {
      const visibilityData = await StorageService.loadData("graph_visibility_state");
      if (visibilityData) {
        setVisibleGraphs(visibilityData);
      }
    } catch (error) {
      console.error("Error loading graph visibility state:", error);
    }
  };

  const saveVisibilityState = async (newState) => {
    try {
      await StorageService.saveData("graph_visibility_state", newState);
    } catch (error) {
      console.error("Error saving graph visibility state:", error);
    }
  };

  const savePersistedData = async () => {
    try {
      await StorageService.saveData("observation_min_max_data", minMaxTracking);
      await StorageService.saveData("observation_historical_data", historicalData);
      await StorageService.saveData("observation_order", observationOrder);
    } catch (error) {
      console.error("Error in savePersistedData:", error);
    }
  };

  const updateSensorNotifications = async (currentObservations) => {
    if (BackgroundMonitoringService.isEnabled() && 
        BackgroundMonitoringService.isDetailedNotificationsEnabled() && 
        currentObservations.length > 0) {
      await BackgroundMonitoringService.updateNotificationsForObservations(currentObservations);
    }
  };

  const checkBackgroundMonitoringStatus = async () => {
    const enabled = BackgroundMonitoringService.isEnabled();
    setBackgroundMonitoringEnabled(enabled);
  };

  const toggleBackgroundMonitoring = async (forceEnable) => {
    try {
      if (forceEnable !== undefined) {
        const currentState = BackgroundMonitoringService.isEnabled();
        if (forceEnable !== currentState) {
          await BackgroundMonitoringService.toggleEnabled();
        }
      } else {
        await BackgroundMonitoringService.toggleEnabled();
      }
      
      setBackgroundMonitoringEnabled(BackgroundMonitoringService.isEnabled());
    } catch (error) {
      console.error('Error toggling background monitoring:', error);
    }
  };

  const toggleGraph = (index) => {
    setVisibleGraphs(prev => {
      const newVisibleGraphs = {
        ...prev,
        [index]: !prev[index]
      };
      saveVisibilityState(newVisibleGraphs);
      return newVisibleGraphs;
    });
  };

  const toggleAllGraphs = () => {
    const allHidden = Object.values(visibleGraphs).every(v => !v);
    const newVisibleGraphs = {};
    
    observations.forEach((_, index) => {
      newVisibleGraphs[index] = allHidden;
    });
    
    saveVisibilityState(newVisibleGraphs);
    setVisibleGraphs(newVisibleGraphs);
  };

  const changeTimeRange = (observationKey, range) => {
    setTimeRanges(prev => ({
      ...prev,
      [observationKey]: range
    }));
    
    const cacheKey = `${observationKey}_${timeRanges[observationKey]}`;
    if (graphCache[cacheKey]) {
      delete graphCache[cacheKey];
    }
  };

  const clearAllData = async () => {
    setLoading(true);
    
    try {
      await StorageService.clearData("observation_min_max_data");
      await StorageService.clearData("observation_historical_data");
      await StorageService.clearData("observation_order");
      
      // Reset state and refs
      Object.keys(minMaxTracking).forEach(key => delete minMaxTracking[key]);
      Object.keys(historicalData).forEach(key => delete historicalData[key]);
      Object.keys(graphCache).forEach(key => delete graphCache[key]);
      
      setObservations([]);
      setObservationOrder([]);
      
      return true;
    } catch (error) {
      console.error("Error clearing data:", error);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Update the viewSpikes function to handle 'all spikes' mode
  const viewSpikes = async (observation, allSpikes = false) => {
    setSpikesLoading(true);

    try {
      let spikes = [];
      
      if (allSpikes) {
        // All spikes mode - gather spikes from all observations
        const allSpikesData = [];
        
        for (const obs of observations) {
          if (obs && obs.key) {
            const obsSpikes = await getSpikes(obs.key);
            if (obsSpikes && obsSpikes.length > 0) {
              // Add observation info to each spike
              const augmentedSpikes = obsSpikes.map(spike => ({
                ...spike,
                observationTitle: obs.title || obs.sensorType,
                observationKey: obs.key
              }));
              allSpikesData.push(...augmentedSpikes);
            }
          }
        }
        
        // Sort by timestamp (most recent first)
        allSpikesData.sort((a, b) => b.timestamp - a.timestamp);
        spikes = allSpikesData;
      } 
      else if (observation && observation.key) {
        // Single observation mode
        spikes = await getSpikes(observation.key);
      }
      
      setSpikesData({
        observation,
        spikes: spikes || [],
        isGlobalView: allSpikes
      });
    } catch (error) {
      console.error('Error loading spikes:', error);
      setSpikesData({
        observation,
        spikes: [],
        isGlobalView: allSpikes
      });
    } finally {
      setSpikesLoading(false);
    }
  };

  const clearSpikeData = async (observationKey) => {
    if (!observationKey) return false;
    
    try {
      await clearSpikes(observationKey);
      return true;
    } catch (error) {
      console.error('Error clearing spikes:', error);
      return false;
    }
  };

  const getVisibleDataPoints = useCallback((key) => {
    const timeRange = timeRanges[key] || 'day';
    const hist = historicalData[key];
    
    if (!hist || !Array.isArray(hist.values) || !Array.isArray(hist.timestamps)) {
      return { values: [], timestamps: [] };
    }
    
    if (timeRange === 'all') {
      return {
        values: hist.values,
        timestamps: hist.timestamps
      };
    }
    
    const now = Date.now();
    let cutoff = now - 24 * 60 * 60 * 1000; // default: day
    
    if (timeRange === 'week') {
      cutoff = now - 7 * 24 * 60 * 60 * 1000;
    } else if (timeRange === 'month') {
      cutoff = now - 30 * 24 * 60 * 60 * 1000;
    }
    
    const filteredIndices = hist.timestamps
      .map((t, i) => ({ index: i, timestamp: t }))
      .filter(item => item.timestamp >= cutoff)
      .map(item => item.index);
    
    return {
      values: filteredIndices.map(i => hist.values[i]),
      timestamps: filteredIndices.map(i => hist.timestamps[i])
    };
  }, [timeRanges, historicalData]);

  const formatTime = (timestamp) => {
    if (!timestamp) return "";
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return "Invalid time";
      return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
    } catch (error) {
      return "Invalid time";
    }
  };

  // Add new refreshData method that re-processes without clearing history
  const refreshData = useCallback((clearExisting = false) => {
    setLoading(true);
    setShouldClearData(clearExisting);
    
    // Increment refresh trigger to force reprocessing
    setRefreshTrigger(prev => prev + 1);
    
    if (clearExisting) {
      // Force a wipe if caller really wants
      setObservations([]);
      setMinMaxTracking({});
      setHistoricalData({});
      setObservationHistory({});
      setObservationOrder([]);
    }
    
    // The actual processing should be triggered by the useEffect that depends on refreshTrigger
  }, []);

  // Add or modify the useEffect that processes observations
  useEffect(() => {
    // Process observations whenever refreshTrigger changes
    processObservations(true);
    
    // Reset the clear flag after processing
    if (shouldClearData) {
      setShouldClearData(false);
    }
  }, [refreshTrigger, rawObservationList, requestList]);

  return {
    observations,
    loading,
    timeRanges,
    visibleGraphs,
    sortMethod,
    spikesData,
    spikesLoading,
    toggleGraph,
    toggleAllGraphs,
    changeTimeRange,
    changeSortMethod,
    clearAllData,
    viewSpikes,
    clearSpikeData,
    getVisibleDataPoints,
    formatTime,
    refreshData
  };
}
