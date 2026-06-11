/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Custom hooks extracted from the Describe screen for broker connection,
 * sensor status, service requests, aspect deletion, submission, and UI helpers.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ToastAndroid } from 'react-native';
import { useSelector } from 'react-redux';
import _ from 'underscore';
import uuid from 'react-native-uuid';
import * as RNFS from 'react-native-fs';

import store from '../config/store';
import MQTTClientService from '../service/MQTTClientService';
import AspectService from '../service/AspectService';
import MeasurementUnitService from '../service/MeasurementUnitService';
import ServiceRequestParser from '../service/ServiceRequestParser';
import Constants from '../constant/constants';
import { selectResponseList } from '../store/selectors/index';
import { selectObservationList } from '../store/selectors/observationSelectors';

// ──────────────────────────────────────────────
// useBrokerConnection
// ──────────────────────────────────────────────
export const useBrokerConnection = () => {
  const [brokerState, setBrokerState] = useState(false);

  useEffect(() => {
    const check = () => {
      const connected = !!(
        MQTTClientService.mqtt &&
        MQTTClientService.mqtt.isConnected &&
        MQTTClientService.mqtt.isConnected()
      );
      setBrokerState(connected);
    };

    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, []);

  return { brokerState };
};

// ──────────────────────────────────────────────
// useSensorAndDeviceStatus
// ──────────────────────────────────────────────
export const useSensorAndDeviceStatus = (deviceList, messages) => {
  const [sensorList, setSensorList] = useState([]);
  const [isMounted, setIsMounted] = useState(false);
  const [sensorActiveCache, setSensorActiveCache] = useState({});

  const requestList = useSelector(state => state.request?.requestList || []);
  const responseList = useSelector(selectResponseList);
  const observationList = useSelector(selectObservationList);

  const calculateSensorActive = useCallback((sensorType) => {
    if (!sensorType) { return false; }

    const sensorTypeLower = sensorType.toLowerCase();

    const isOnlineDevice = (deviceList || []).some(device => {
      if (!device) { return false; }
      const deviceName = (device.name || device.type || '').toLowerCase();
      if (deviceName === sensorTypeLower || deviceName.includes(sensorTypeLower) ||
          sensorTypeLower.includes(deviceName)) { return true; }
      if (device.properties) {
        if (Object.values(device.properties).some(
          p => typeof p === 'string' && p.toLowerCase() === sensorTypeLower
        )) { return true; }
      }
      if (Array.isArray(device.sensors)) {
        if (device.sensors.some(
          s => s && (s.toLowerCase() === sensorTypeLower || s.toLowerCase().includes(sensorTypeLower))
        )) { return true; }
      }
      return false;
    });

    if (isOnlineDevice) { return true; }

    const hasActiveResponse = responseList.some(response => {
      if (!response || !response.grouping) { return false; }
      return Object.keys(response.grouping).some(requestId => {
        const req = requestList.find(r => r.uuid === requestId);
        return req && req.featureOfInterest === sensorType && !req.deleted;
      });
    });

    const hasObservations = observationList.some(obs => {
      if (!obs || !obs.requestId) { return false; }
      const req = requestList.find(r => r.uuid === obs.requestId);
      return req && req.featureOfInterest === sensorType && !req.deleted;
    });

    return hasActiveResponse || hasObservations;
  }, [deviceList, requestList, responseList, observationList]);

  const isSensorActive = useCallback((sensorType) => {
    if (!sensorType) { return false; }
    if (Object.prototype.hasOwnProperty.call(sensorActiveCache, sensorType)) {
      return sensorActiveCache[sensorType];
    }
    return calculateSensorActive(sensorType);
  }, [sensorActiveCache, calculateSensorActive]);

  const getActualSensorCount = useCallback(() => {
    return (deviceList || []).length;
  }, [deviceList]);

  useEffect(() => {
    if (!messages || Object.keys(messages).length === 0) { return; }
    const sorted = _.sortBy(
      Array.from(MeasurementUnitService.getSensorMap(messages).values()),
      s => s
    );
    setSensorList(sorted.map(s => ({ value: s, label: s })));
  }, [messages]);

  useEffect(() => {
    const newCache = {};
    sensorList.forEach(sensor => {
      if (sensor && sensor.value) {
        newCache[sensor.value] = calculateSensorActive(sensor.value);
      }
    });
    setSensorActiveCache(newCache);
  }, [deviceList, requestList, responseList, observationList, sensorList, calculateSensorActive]);

  return {
    sensorList,
    isSensorActive,
    calculateSensorActive,
    isMounted,
    setIsMounted,
    getActualSensorCount,
    sensorActiveCache,
  };
};

// ──────────────────────────────────────────────
// useServiceRequests
// ──────────────────────────────────────────────
export const useServiceRequests = (requestList, isMounted) => {
  const debouncedUpdateRef = useRef(null);
  const isUpdatingRef = useRef(false);

  const responseList = useSelector(selectResponseList);
  const observationList = useSelector(selectObservationList);

  const getMonitoredAspectList = useCallback(() => {
    let monitoredAspects = [];

    for (const response of responseList) {
      if (response && response.grouping) {
        const exists = monitoredAspects.some(a =>
          a && a.grouping &&
          JSON.stringify(Object.keys(a.grouping).sort()) ===
          JSON.stringify(Object.keys(response.grouping).sort())
        );
        if (!exists) { monitoredAspects.push(response); }
      }
    }

    if (monitoredAspects.length === 0 && observationList.length > 0) {
      const groups = {};
      for (const obs of observationList) {
        if (obs && obs.requestId) {
          if (!groups[obs.requestId]) { groups[obs.requestId] = []; }
          groups[obs.requestId].push(obs);
        }
      }
      for (const requestId of Object.keys(groups)) {
        monitoredAspects.push({
          grouping: {
            [requestId]: {
              aggregation1: {
                sensor_list: groups[requestId].reduce((acc, o) => acc.concat(o.sensorList || []), []),
              },
            },
          },
        });
      }
    }

    return monitoredAspects;
  }, [responseList, observationList]);

  const getMonitoredAspectListText = useCallback((requestId) => {
    if (!requestId) { return { item: 'Unknown', isExternal: false }; }
    const request = (requestList || []).find(r => r.uuid === requestId);
    if (request) {
      try {
        const state = store.getState();
        const messages = state.language?.messages || {};
        if (request.featureOfInterest && request.location && request.threshold && request.unitOfMeasurement) {
          let text = (messages.monitoredAspectListItem || '$ $ $ $')
            .replace('$', () => request.featureOfInterest)
            .replace('$', () => request.location)
            .replace('$', () => request.threshold)
            .replace('$', () => request.unitOfMeasurement);
          return { item: text, isExternal: request.isExternal };
        }
        return {
          item: `${request.featureOfInterest || 'Unknown'} (${requestId.substring(0, 8)}...)`,
          isExternal: request.isExternal,
        };
      } catch {
        return { item: `Request ${requestId.substring(0, 8)}...`, isExternal: false };
      }
    }
    return { item: `Request ${requestId.substring(0, 8)}...`, isExternal: false };
  }, [requestList]);

  const createUpdateMonitoredAspectList = useCallback((measurementState, setMeasurementState) => {
    setMeasurementState(prev => ({
      ...prev,
      monitoredAspectList: getMonitoredAspectList(),
    }));
  }, [getMonitoredAspectList]);

  const setupDebouncedUpdate = useCallback((getAspectList, setMeasurementState) => {
    const unsubscribe = store.subscribe(() => {
      if (!isUpdatingRef.current) {
        isUpdatingRef.current = true;
        requestAnimationFrame(() => {
          try {
            setMeasurementState(prev => ({
              ...prev,
              monitoredAspectList: getAspectList(),
            }));
          } finally {
            setTimeout(() => { isUpdatingRef.current = false; }, 500);
          }
        });
      }
    });
    return unsubscribe;
  }, []);

  return {
    getMonitoredAspectList,
    createUpdateMonitoredAspectList,
    setupDebouncedUpdate,
    getMonitoredAspectListText,
    debouncedUpdateRef,
    isUpdatingRef,
  };
};

// ──────────────────────────────────────────────
// useAspectDeletion
// ──────────────────────────────────────────────
export const useAspectDeletion = (requestList, observationList) => {
  const deleteAspect = useCallback((requestId) => {
    (observationList || []).forEach(obs => {
      if (obs.requestId === requestId) {
        store.dispatch({ type: 'REMOVE_OBSERVATION', observation: obs });
      }
    });
    store.dispatch({ type: 'REMOVE_REQUEST_FROM_RESPONSE', requestId });
    store.dispatch({
      type: 'REMOVE_REQUEST',
      request: AspectService.findRequestById(requestId, requestList || []),
    });

    const deleteRequest = { requestId };
    if (MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected()) {
      MQTTClientService.send(
        Constants.constants.DELETE_REQUEST_TOPIC,
        JSON.stringify(deleteRequest)
      );
    } else {
      store.dispatch({ type: 'ENQUEUE_PENDING_DELETE', requestId });
      ToastAndroid.show('Deleted locally. Will sync when back online.', ToastAndroid.SHORT);
    }

    ToastAndroid.show('Request deleted', ToastAndroid.SHORT);
  }, [requestList, observationList]);

  return { deleteAspect };
};

// ──────────────────────────────────────────────
// useServiceSubmission
// ──────────────────────────────────────────────
export const useServiceSubmission = (measurementState, setMeasurementState, updateMonitoredAspectList, messages) => {
  const [submissionInProgress, setSubmissionInProgress] = useState(false);
  const [submissionResultModalVisible, setSubmissionResultModalVisible] = useState(false);
  const [submissionResult, setSubmissionResult] = useState({ success: false, message: '' });
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const domainTypes = React.useMemo(() => {
    const map = new Map();
    map.set('health', messages.health);
    map.set('logistics', messages.logistics);
    map.set('agriculture', messages.agriculture);
    map.set('smartCity', messages.smartCity);
    map.set('buildingManagement', messages.buildingManagement);
    map.set('manufacturing', messages.manufacturing);
    return map;
  }, [messages]);

  const monitoringAspectSentenceTypes = React.useMemo(() => {
    const map = new Map();
    map.set('objectsThings', (messages.objects || '') + '/' + (messages.things || ''));
    map.set('places', messages.places);
    return map;
  }, [messages]);

  const showSubmissionResult = useCallback((success, message) => {
    setSubmissionResult({ success, message });
    setSubmissionResultModalVisible(true);
  }, []);

  const handleFileBasedRequest = useCallback(async (request) => {
    if (!measurementState.pickedFileURI) {
      throw new Error('No file selected');
    }
    const fileContent = await RNFS.readFile(measurementState.pickedFileURI, 'utf8');
    const parseResult = ServiceRequestParser.parseServiceDescription(
      fileContent,
      measurementState.pickedFileName
    );
    if (!parseResult || !parseResult.success) {
      throw new Error('Failed to parse service file: ' + (parseResult?.message || 'Unknown error'));
    }
    let measurementType = request.featureOfInterest;
    if (fileContent.toLowerCase().includes('temperature') || fileContent.toLowerCase().includes('celsius')) {
      measurementType = 'Temperature';
    } else if (fileContent.toLowerCase().includes('humidity')) {
      measurementType = 'Humidity';
    } else if (fileContent.toLowerCase().includes('pressure')) {
      measurementType = 'Pressure';
    } else if (fileContent.toLowerCase().includes('occupancy')) {
      measurementType = 'Occupancy';
    }
    if (measurementType && measurementType !== request.featureOfInterest) {
      request.featureOfInterest = measurementType;
      request.unitOfMeasurement = MeasurementUnitService.getUnitOfMeasurementByAspect(measurementType.toLowerCase());
      setMeasurementState(prev => ({ ...prev, selectedMeasurementType: measurementType }));
    }
    return {
      ...request,
      serviceDescription: parseResult.data,
      fileName: measurementState.pickedFileName,
      isFileBasedRequest: true,
    };
  }, [measurementState, setMeasurementState]);

  const handleMqttRequest = useCallback(async (request) => {
    if (!MQTTClientService.mqtt || !MQTTClientService.mqtt.isConnected()) {
      const err = new Error("Couldn't reach MQTT broker—please check your connection.");
      err.code = 'BROKER_UNAVAILABLE';
      throw err;
    }
    const topic = Constants.constants.OBSERVATION_REQUEST_TOPIC || 'service/create';
    const message = {
      QuantityKind: request.featureOfInterest,
      featureOfInterest: request.featureOfInterest,
      unitOfMeasurement: request.unitOfMeasurement,
      threshold: request.threshold,
      creatorId: Constants.constants.CREATOR_ID || 'anonymous',
      location: request.location.replace(' ', '-'),
      uuid: request.uuid,
      timestamp: request.timestamp,
    };
    if (measurementState.selectedDomain) {
      message.domain = domainTypes.get(measurementState.selectedDomain);
      message.domainDetail = MeasurementUnitService.getDomainMapByType(
        measurementState.selectedDomain, messages
      )?.get(measurementState.selectedDomainDetail);
    }
    if (measurementState.selectedMonitoringAspect) {
      message.monitoringAspect = monitoringAspectSentenceTypes.get(measurementState.selectedMonitoringAspect);
      message.monitoringAspectDetail = MeasurementUnitService.getMonitoringAspectMapByType(
        measurementState.selectedMonitoringAspect, messages
      )?.get(measurementState.selectedMonitoringAspectDetail);
    }
    const success = await MQTTClientService.send(topic, JSON.stringify(message));
    if (!success) { throw new Error('Failed to send MQTT request'); }
    return success;
  }, [measurementState, messages, domainTypes, monitoringAspectSentenceTypes]);

  const submit = useCallback(async (msgs) => {
    const effectiveMessages = msgs || messages;
    setHasSubmitted(false);

    if (!measurementState.serviceRequestViaFile && !measurementState.selectedMeasurementType) {
      showSubmissionResult(false, 'Please select a measurement type');
      return;
    }
    if (!measurementState.threshold) {
      showSubmissionResult(false, 'Please enter a threshold value');
      return;
    }
    if (isNaN(parseFloat(measurementState.threshold))) {
      showSubmissionResult(false, 'Please enter a valid numeric threshold value');
      return;
    }
    if (measurementState.serviceRequestViaFile &&
        (!measurementState.pickedFileURI ||
         measurementState.pickedFileName === effectiveMessages.fileNotSelected)) {
      showSubmissionResult(false, 'Please select a file for import');
      return;
    }

    setSubmissionInProgress(true);
    try {
      const requestId = uuid.v4();
      const request = {
        uuid: requestId,
        timestamp: Date.now(),
        featureOfInterest: measurementState.selectedMeasurementType || 'Unknown',
        location: measurementState.areaOfInterest,
        threshold: measurementState.threshold,
        unitOfMeasurement: measurementState.selectedMeasurementType ?
          MeasurementUnitService.getUnitOfMeasurementByAspect(measurementState.selectedMeasurementType) :
          'unit',
        deleted: false,
        status: 'pending',
      };

      let success = false;
      let processedRequest = request;

      if (measurementState.serviceRequestViaFile) {
        processedRequest = await handleFileBasedRequest(request);
        if (processedRequest) { success = true; }
      } else {
        try {
          success = await handleMqttRequest(request);
        } catch (mqttError) {
          if (mqttError.code === 'BROKER_UNAVAILABLE') {
            request.status = 'offline';
            store.dispatch({ type: 'ADD_REQUEST', request });
            ToastAndroid.show('Request saved offline. Will send when connection is restored.', ToastAndroid.SHORT);
            setHasSubmitted(true);
            setSubmissionInProgress(false);
            return;
          }
          throw mqttError;
        }
      }

      if (success) {
        store.dispatch({ type: 'ADD_REQUEST', request: processedRequest });
        setTimeout(updateMonitoredAspectList, 100);
        showSubmissionResult(true, 'Service request submitted successfully');
        if (!hasSubmitted) {
          ToastAndroid.show('Service request submitted successfully', ToastAndroid.SHORT);
          setHasSubmitted(true);
        }
      } else {
        throw new Error('Request submission failed');
      }
    } catch (error) {
      console.error('Error submitting request:', error);
      showSubmissionResult(false, 'Error submitting request: ' + (error.message || 'Unknown error'));
    } finally {
      setSubmissionInProgress(false);
    }
  }, [measurementState, messages, hasSubmitted, showSubmissionResult, handleFileBasedRequest, handleMqttRequest, updateMonitoredAspectList]);

  return {
    submissionInProgress,
    submissionResultModalVisible,
    submissionResult,
    hasSubmitted,
    setSubmissionResultModalVisible,
    submit,
  };
};

// ──────────────────────────────────────────────
// useUIHelpers
// ──────────────────────────────────────────────
export const useUIHelpers = (messages) => {
  const [refreshing, setRefreshing] = useState(false);
  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [howToModalVisible, setHowToModalVisible] = useState(false);
  const [showFileBrowser, setShowFileBrowser] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');

  const toastTimeoutRef = useRef(null);
  const toastQueueRef = useRef([]);

  const handleToastDismiss = useCallback(() => {
    setToastVisible(false);
    toastTimeoutRef.current = setTimeout(() => {
      if (toastQueueRef.current.length > 0) {
        const next = toastQueueRef.current.shift();
        setToastMessage(next.message);
        setToastType(next.type);
        setToastVisible(true);
      }
    }, 300);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) { clearTimeout(toastTimeoutRef.current); }
    };
  }, []);

  const getAreaOfInterestList = useCallback(() => [
    messages.perDevice,
    messages.perRoom,
    messages.perFloor,
    messages.perBuilding,
  ], [messages]);

  return {
    refreshing,
    setRefreshing,
    resetModalVisible,
    setResetModalVisible,
    howToModalVisible,
    setHowToModalVisible,
    showFileBrowser,
    setShowFileBrowser,
    toastVisible,
    toastMessage,
    toastType,
    handleToastDismiss,
    getAreaOfInterestList,
  };
};
