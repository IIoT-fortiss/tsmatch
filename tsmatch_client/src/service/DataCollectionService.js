/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 * Description: This service handles simulated data generation for active service requests,
 * including foreground/background collection, sensor registration, and observation persistence.
 */

import RequestService from './RequestService';
import ObservationService from './ObservationService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import dataAggregationService from './DataAggregationService';
import observationManager from './ObservationManager';
import ForegroundServiceUtil from '../utils/ForegroundServiceUtil';

class DataCollectionService {
  constructor() {
    this.requestService = new RequestService();
    this.observationService = new ObservationService();
    this.isRunning = false;
    this.collectionIntervals = {};
    this.sensorRegistrations = {};
    
    // Aumentar a frequência de geração de dados para melhorar a visualização
    this.defaultGenerationInterval = 2000; // 2 segundos entre pontos de dados
    this.initialFastDataInterval = 1000; // 1 segundo para dados iniciais
    
    // Armazenar intervalos por request para poder cancelar quando necessário
    this.initialDataIntervals = {};
    
    // Add flag to track if background service is running
    this.isBackgroundServiceRunning = false;
    
    // Load previous state
    this.init();
  }
  
  async init() {
    try {
      const wasRunning = await AsyncStorage.getItem('data_collection_running');
      if (wasRunning === 'true') {
        this.start();
      }
      
      const sensorRegs = await AsyncStorage.getItem('sensor_registrations');
      if (sensorRegs) {
        this.sensorRegistrations = JSON.parse(sensorRegs);
      }
    } catch (error) {
      console.error('Error initializing data collection service:', error);
    }
  }
  
  async start() {
    if (this.isRunning) return;
    
    this.isRunning = true;
    await AsyncStorage.setItem('data_collection_running', 'true');
    
    const activeRequests = this.requestService.getRequestList()
      .filter(req => req.status === 'active' || !req.status);
    
    activeRequests.forEach(request => {
      this.startCollectionForRequest(request.id);
    });
    
    // Start foreground service if there are active requests
    if (activeRequests.length > 0) {
      this.startBackgroundService();
    }
    
    console.log(`Data collection started for ${activeRequests.length} requests`);
  }
  
  async stop() {
    this.isRunning = false;
    await AsyncStorage.setItem('data_collection_running', 'false');
    
    Object.values(this.collectionIntervals).forEach(intervalId => {
      clearInterval(intervalId);
    });
    
    this.collectionIntervals = {};
    
    // Stop foreground service when stopping data collection
    this.stopBackgroundService();
    
    console.log('Data collection stopped');
  }
  
  // New method to start background service
  startBackgroundService() {
    if (this.isBackgroundServiceRunning) return;
    
    // The callback function that will be executed by the headless JS task
    const backgroundCallback = () => {
      console.log('🛰️ Background data collection running:', new Date().toISOString());
      
      // Process all active requests
      const activeRequests = this.requestService.getRequestList()
        .filter(req => req.status === 'active' || !req.status);
      
      activeRequests.forEach(request => {
        this.generateDataPoint(request);
      });
    };
    
    // Start the foreground service with our callback
    ForegroundServiceUtil.startService(
      backgroundCallback,
      30000, // Run every 30 seconds in background
      {
        id: 144,
        title: "Sensor Monitor",
        message: "Collecting sensor data in background",
        icon: "ic_notification",
      }
    );
    
    this.isBackgroundServiceRunning = true;
    console.log('Background service started for data collection');
  }
  
  // New method to stop background service
  stopBackgroundService() {
    if (!this.isBackgroundServiceRunning) return;
    
    ForegroundServiceUtil.stopService();
    this.isBackgroundServiceRunning = false;
    console.log('Background service stopped');
  }
  
  startCollectionForRequest(requestId) {
    if (this.collectionIntervals[requestId]) {
      return;
    }
    
    const request = this.requestService.findRequestById(requestId);
    if (!request) {
      console.error(`Cannot start collection for request ${requestId}: Request not found`);
      return;
    }
    
    console.log(`Starting data collection for request ${requestId} (${request.featureOfInterest})`);
    
    this.generateInitialDataPointsRapidly(request);
    
    this.generateDataPoint(request);
    
    this.registerSensorLocation(request);
    
    const intervalId = setInterval(() => {
      this.generateDataPoint(request);
    }, this.defaultGenerationInterval);
    
    this.collectionIntervals[requestId] = intervalId;
    console.log(`Started regular data collection for request ${requestId}`);
    
    // When starting collection for a request, make sure background service is running
    if (!this.isBackgroundServiceRunning) {
      this.startBackgroundService();
    }
  }
  
  generateInitialDataPointsRapidly(request) {
    if (!request || !request.id) return;
    
    console.log(`Generating rapid initial data points for request: ${request.id}`);
    
    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.generateDataPoint(request);
      }, i * 200);
    }
    
    const fastIntervalId = setInterval(() => {
      this.generateDataPoint(request);
    }, this.initialFastDataInterval);
    
    this.initialDataIntervals[request.id] = fastIntervalId;
    
    setTimeout(() => {
      if (this.initialDataIntervals[request.id]) {
        clearInterval(this.initialDataIntervals[request.id]);
        delete this.initialDataIntervals[request.id];
        console.log(`Finished rapid initial data generation for request: ${request.id}`);
      }
    }, 5000);
  }
  
  stopCollectionForRequest(requestId) {
    if (this.collectionIntervals[requestId]) {
      clearInterval(this.collectionIntervals[requestId]);
      delete this.collectionIntervals[requestId];
      
      this.unregisterSensorLocation(requestId);
      
      console.log(`Stopped regular data collection for request ${requestId}`);
    }
    
    if (this.initialDataIntervals[requestId]) {
      clearInterval(this.initialDataIntervals[requestId]);
      delete this.initialDataIntervals[requestId];
      console.log(`Stopped rapid initial data generation for request: ${requestId}`);
    }
    
    // Check if there are any active requests left
    const activeRequestCount = Object.keys(this.collectionIntervals).length;
    
    // If this was the last active request, stop the background service too
    if (activeRequestCount === 0) {
      this.stopBackgroundService();
    }
  }
  
  registerSensorLocation(request) {
    if (!request || !request.id) return;
    
    const locationType = (request.areaOfInterest || '').toLowerCase();
    if (!dataAggregationService.needsAggregation(locationType)) {
      return;
    }
    
    const locationKey = `${locationType}-${request.location || 'default'}`;
    
    if (!this.sensorRegistrations[locationKey]) {
      this.sensorRegistrations[locationKey] = [];
    }
    
    if (!this.sensorRegistrations[locationKey].includes(request.id)) {
      this.sensorRegistrations[locationKey].push(request.id);
      this.saveSensorRegistrations();
    }
  }
  
  unregisterSensorLocation(requestId) {
    let updated = false;
    
    Object.keys(this.sensorRegistrations).forEach(locationKey => {
      const index = this.sensorRegistrations[locationKey].indexOf(requestId);
      if (index !== -1) {
        this.sensorRegistrations[locationKey].splice(index, 1);
        updated = true;
        
        if (this.sensorRegistrations[locationKey].length === 0) {
          delete this.sensorRegistrations[locationKey];
        }
      }
    });
    
    if (updated) {
      this.saveSensorRegistrations();
    }
  }
  
  async saveSensorRegistrations() {
    try {
      await AsyncStorage.setItem(
        'sensor_registrations', 
        JSON.stringify(this.sensorRegistrations)
      );
    } catch (error) {
      console.error('Error saving sensor registrations:', error);
    }
  }
  
  generateDataPoint(request) {
    try {
      const prevObservations = this.observationService.getObservationList()
        .filter(obs => obs.requestId === request.id)
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 5);
      
      let newValue;
      
      if (prevObservations.length > 0) {
        const prevValue = parseFloat(prevObservations[0].value);
        if (!isNaN(prevValue)) {
          const featureType = (request.featureOfInterest || '').toLowerCase();
          
          if (featureType.includes('temp')) {
            newValue = prevValue + (Math.random() * 0.4 - 0.2);
            newValue = Math.max(15, Math.min(30, newValue));
          } else if (featureType.includes('humid')) {
            newValue = prevValue + (Math.random() * 1.5 - 0.75);
            newValue = Math.max(30, Math.min(80, newValue));
          } else if (featureType.includes('acoustic') || featureType.includes('sound')) {
            newValue = prevValue + (Math.random() * 6 - 3);
            newValue = Math.max(20, Math.min(80, newValue));
          } else {
            const changePercent = Math.random() * 0.06 - 0.03;
            newValue = prevValue * (1 + changePercent);
          }
        } else {
          newValue = this.generateInitialValue(request);
        }
      } else {
        newValue = this.generateInitialValue(request);
      }
      
      const timestamp = Date.now();
      
      const locationType = (request.areaOfInterest || '').toLowerCase();
      const isAggregated = dataAggregationService.needsAggregation(locationType);
      
      const observation = {
        id: `obs_${timestamp}_${Math.random().toString(36).substr(2, 9)}`,
        requestId: request.id,
        value: newValue.toFixed(1),
        timestamp: timestamp,
        location: request.location || "default",
        locationType: locationType,
        isAggregated: isAggregated
      };
      
      observationManager.addObservation(observation).then(() => {
        this.observationService.addObservation(observation);
      });
      
    } catch (error) {
      console.error(`Error generating data point for request ${request?.id}:`, error);
    }
  }
  
  generateInitialValue(request) {
    const featureType = (request.featureOfInterest || '').toLowerCase();
    
    if (featureType.includes('temp')) {
      return 22 + (Math.random() * 4 - 2);
    } else if (featureType.includes('humid')) {
      return 50 + (Math.random() * 10 - 5);
    } else if (featureType.includes('acoustic') || featureType.includes('sound')) {
      return 40 + (Math.random() * 10 - 5);
    } else if (featureType.includes('pressure')) {
      return 1013 + (Math.random() * 10 - 5);
    } else if (featureType.includes('light')) {
      return 500 + (Math.random() * 200 - 100);
    }
    
    return Math.random() * 100;
  }
}

const dataCollectionService = new DataCollectionService();
export default dataCollectionService;
