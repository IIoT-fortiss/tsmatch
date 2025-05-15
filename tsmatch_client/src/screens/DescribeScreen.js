/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Result screen for sensor monitoring service requests, displaying matched and unmatched results.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  ScrollView,
  Animated,
  FlatList,
  Modal,
  PermissionsAndroid,
  Image,
  Alert,
} from 'react-native';
import { connect, useSelector } from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import BottomNavigation from '../components/navigation/BottomNavigation';
import Constants from '../constant/constants';
import COLORS from '../theme/colors';
import MQTTClientService from '../service/MQTTClientService';
import uuid from 'react-native-uuid';
import store from '../config/store';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import AspectService from '../service/AspectService';
import MeasurementUnitService from '../service/MeasurementUnitService';
import _ from 'underscore';
import ServiceRequestParser from '../service/ServiceRequestParser';
import * as RNFS from 'react-native-fs';

// Import components from our new file
import { 
  FileBrowser, 
  ServiceListModal, 
  SearchablePicker, 
  CustomDropdown,
  ModernCOLORS, 
  Card, 
  Button, 
  ProgressSteps,
  FormInputGroup,
  StandardInputContainer,
  RequestItem,
  ToastNotification,
  styles as componentStyles
} from '../components/ServiceComponents';

// ------------------------
// Main Describe Component
// ------------------------
function Describe({ route, navigation }) {
  const {
    initialMeasurement = null,
    preSelectedDevice = null,
    device = null,
  } = route.params || {};

  const messages = useSelector(state => state.language.messages);
  const deviceList = useSelector(state => state.device.deviceList);
  const requestList = useSelector(state => state.request.requestList);
  const responseList = useSelector(state => state.response.responseList);
  const observationList = useSelector(state => state.observation.observationList);
  const pendingDeleteRequests = useSelector(state => state.request.pendingDeleteRequests || []);

  const deleteAspect = (requestId) => {
    observationList.forEach(obs => {
      if (obs.requestId === requestId) {
        store.dispatch({ type: 'REMOVE_OBSERVATION', observation: obs });
      }
    });
    store.dispatch({ type: 'REMOVE_REQUEST_FROM_RESPONSE', requestId });
    store.dispatch({
      type: 'REMOVE_REQUEST',
      request: AspectService.findRequestById(requestId, requestList),
    });

    const deleteRequest = { requestId };
    if (MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected()) {
      MQTTClientService.send(
        Constants.constants.DELETE_REQUEST_TOPIC,
        JSON.stringify(deleteRequest)
      );
    } else {
      store.dispatch({
        type: 'ENQUEUE_PENDING_DELETE',
        requestId,
      });
      ToastAndroid.show('Deleted locally. Will sync when back online.', ToastAndroid.SHORT);
    }

    setTimeout(updateMonitoredAspectList, 100);
    ToastAndroid.show('Request deleted', ToastAndroid.SHORT);
  };

  const DEBUG_LOGGING = false;

  const [sensorActiveCache, setSensorActiveCache] = useState({});

  const calculateSensorActive = React.useCallback((sensorType) => {
    if (!sensorType) {return false;}

    const isOnlineDevice = deviceList.some(device => {
      if (!device) {return false;}

      const deviceName = device.name || device.type || '';
      const deviceNameLower = deviceName.toLowerCase();
      const sensorTypeLower = sensorType.toLowerCase();

      if (deviceNameLower === sensorTypeLower ||
          deviceNameLower.includes(sensorTypeLower) ||
          sensorTypeLower.includes(deviceNameLower)) {
        return true;
      }

      if (device.properties) {
        const hasMatchingProperty = Object.values(device.properties).some(prop =>
          typeof prop === 'string' && prop.toLowerCase() === sensorTypeLower
        );

        if (hasMatchingProperty) {return true;}
      }

      if (device.sensors && Array.isArray(device.sensors)) {
        const hasSensor = device.sensors.some(s =>
          s && (s.toLowerCase() === sensorTypeLower || s.toLowerCase().includes(sensorTypeLower))
        );

        if (hasSensor) {return true;}
      }

      return false;
    });

    if (isOnlineDevice) {return true;}

    const hasActiveResponse = responseList.some(response => {
      if (!response || !response.grouping) {return false;}

      return Object.keys(response.grouping).some(requestId => {
        const request = requestList.find(req => req.uuid === requestId);
        return request && request.featureOfInterest === sensorType && !request.deleted;
      });
    });

    const hasObservations = observationList.some(obs => {
      if (!obs || !obs.requestId) {return false;}
      const request = requestList.find(req => req.uuid === obs.requestId);
      return request && request.featureOfInterest === sensorType && !request.deleted;
    });

    return hasActiveResponse || hasObservations;
  }, [deviceList, requestList, responseList, observationList]);

  const isSensorActive = (sensorType) => {
    if (!sensorType) {return false;}

    if (sensorActiveCache.hasOwnProperty(sensorType)) {
      return sensorActiveCache[sensorType];
    }

    return calculateSensorActive(sensorType);
  };
  
  useEffect(() => {
    const newCache = {};

    if (sensorList && sensorList.length > 0) {
      sensorList.forEach(sensor => {
        if (sensor && sensor.value) {
          newCache[sensor.value] = calculateSensorActive(sensor.value);
        }
      });
    }

    setSensorActiveCache(newCache);
  }, [deviceList, requestList, responseList, observationList, sensorList, calculateSensorActive]);

  const getAreaOfInterestList = () => {
    let areaOfInterest = [];
    areaOfInterest.push(messages.perDevice);
    areaOfInterest.push(messages.perRoom);
    areaOfInterest.push(messages.perFloor);
    areaOfInterest.push(messages.perBuilding);
    return areaOfInterest;
  };

  const updateMonitoredAspectList = React.useCallback(() => {
    setMeasurementState(prev => ({
      ...prev,
      monitoredAspectList: getMonitoredAspectList(),
    }));
  }, [getMonitoredAspectList]);

  const [measurementState, setMeasurementState] = useState({
    updateSchedule: messages.everyDay,
    areaOfInterest: messages.perRoom,
    threshold: '30',
    selectedMeasurementType: initialMeasurement || (device?.name) || (preSelectedDevice?.name) || null,
    selectedMonitoringAspect: 'places',
    selectedMonitoringAspectDetail: 'environment',
    selectedDomain: 'buildingManagement',
    selectedDomainDetail: 'offices',
    label: messages.temperature,
    monitoredAspectList: [],
    serviceRequestViaFile: false,
    pickedFileName: messages.fileNotSelected,
    pickedFileURI: null,
    responseList: [],
    requestQueue: [],
    fileName: 'EnvironmentMonitoringService.owl',
    fileList: [
      { value: 'EnvironmentMonitoringService.owl', label: 'EnvironmentMonitoringService.owl' },
      { value: 'MonitoringEnvironmentService_wsdl2.xml', label: 'MonitoringEnvironmentService_wsdl2.xml' },
      { value: 'NewService.xml', label: 'NewService.xml' },
    ],
    serviceRequestHost: '10.0.5.213',
    serviceRequestPort: '8000',
    username: 'username',
    password: 'password',
    currentStep: 0,
    fadeAnim: new Animated.Value(1),
  });

  const [isMounted, setIsMounted] = useState(false);
  const [showFileBrowser, setShowFileBrowser] = useState(false);
  const [howToModalVisible, setHowToModalVisible] = useState(false);
  const [submissionInProgress, setSubmissionInProgress] = useState(false);
  const [submissionResultModalVisible, setSubmissionResultModalVisible] = useState(false);
  const [submissionResult, setSubmissionResult] = useState({ success: false, message: '' });
  const [sensorList, setSensorList] = useState([]);
  const [mqttConnectionStatus, setMqttConnectionStatus] = useState({
    connected: false,
    lastChecked: null,
  });

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState('success');

  const toastTimeoutRef = useRef(null);
  const lastToastRef = useRef({ message: '', timestamp: 0 });
  const toastQueueRef = useRef([]);

  const successToastShownRef = useRef({
    submission: false,
    observation: false,
  });

  const [hasSubmitted, setHasSubmitted] = useState(false);

  const showToast = React.useCallback((message, type = 'success', context = null) => {
    const now = Date.now();
    if (lastToastRef.current.message === message &&
        now - lastToastRef.current.timestamp < 2000) {
      return;
    }

    if (context && successToastShownRef.current[context]) {
      return;
    }

    if (context) {
      successToastShownRef.current[context] = true;
    }

    lastToastRef.current = { message, timestamp: now };

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
      toastTimeoutRef.current = null;
    }

    if (toastVisible) {
      toastQueueRef.current.push({ message, type });

      setToastVisible(false);
      return;
    }

    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  }, [toastVisible]);

  const handleToastDismiss = () => {
    setToastVisible(false);

    toastTimeoutRef.current = setTimeout(() => {
      if (toastQueueRef.current.length > 0) {
        const nextToast = toastQueueRef.current.shift();
        setToastMessage(nextToast.message);
        setToastType(nextToast.type);
        setToastVisible(true);
      }
    }, 300);
  };

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const checkMqttConnection = () => {
    const isConnected = MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected();
    setMqttConnectionStatus({
      connected: isConnected,
      lastChecked: new Date(),
    });
  };

  const measurementTypes = React.useMemo(() => {
    const map = new Map();
    map.set('motion', messages.motion);
    map.set('position', messages.position);
    map.set('energy', messages.energy);
    map.set('environment', messages.environment);
    map.set('mass', messages.mass);
    map.set('biosensor', messages.biosensor);
    return map;
  }, [messages]);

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
    map.set('objectsThings', messages.objects + '/' + messages.things);
    map.set('places', messages.places);
    return map;
  }, [messages]);

  useEffect(() => {
    if (route.params?.initialMeasurement || route.params?.device?.name) {
      const newMeasurement = route.params.initialMeasurement || route.params.device?.name;

      setMeasurementState(prev => ({
        ...prev,
        selectedMeasurementType: newMeasurement,
      }));
    }
  }, [route.params]);

  useEffect(() => {
    setIsMounted(true);

    checkMqttConnection();
    const mqttCheckInterval = setInterval(checkMqttConnection, 15000);

    let sortedSensors = _.sortBy(
      Array.from(MeasurementUnitService.getSensorMap(messages).values()),
      sensor => sensor
    );

    if (sortedSensors && sortedSensors.length > 0) {
      const newSensorList = sortedSensors.map(sensor => ({ value: sensor, label: sensor }));
      setSensorList(newSensorList);

      if (initialMeasurement || device?.name) {
        const measType = initialMeasurement || device?.name;
        const matchingSensor = newSensorList.find(
          s => s.value.toLowerCase() === measType.toLowerCase()
        );

        if (matchingSensor) {
          setMeasurementState(prev => ({
            ...prev,
            selectedMeasurementType: matchingSensor.value,
          }));
        }
      }
    }

    const observationTopic = 'fortiss-org.TSMATCH.NDATA.OBSERVATION';

    const isConnected = MQTTClientService &&
                        MQTTClientService.mqtt &&
                        MQTTClientService.mqtt.isConnected &&
                        MQTTClientService.mqtt.isConnected();

    if (isConnected) {
      try {
        if (typeof MQTTClientService.mqtt.subscribe === 'function') {
          MQTTClientService.mqtt.subscribe(observationTopic, handleObservationMessage);
        } else if (typeof MQTTClientService.subscribe === 'function') {
          MQTTClientService.subscribe(observationTopic, handleObservationMessage);
        }
      } catch (error) {
        if (!error.message || !error.message.includes('not connected')) {
          console.error('Failed to subscribe to MQTT topic:', error);
        }
      }
    }

    const refreshInterval = setInterval(() => {
      updateMonitoredAspectList();
    }, 2000);

    const unsubscribe = store.subscribe(updateMonitoredAspectList);

    return () => {
      setIsMounted(false);
      clearInterval(refreshInterval);
      clearInterval(mqttCheckInterval);
      unsubscribe();

      if (MQTTClientService && MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected && MQTTClientService.mqtt.isConnected()) {
        try {
          if (typeof MQTTClientService.mqtt.unsubscribe === 'function') {
            MQTTClientService.mqtt.unsubscribe(observationTopic);
          } else if (typeof MQTTClientService.unsubscribe === 'function') {
            MQTTClientService.unsubscribe(observationTopic);
          }
        } catch (error) {
          if (!error.message || !error.message.includes('not connected')) {
            console.error('Failed to unsubscribe from MQTT topic:', error);
          }
        }
      }
    };
  }, [device?.name, handleObservationMessage, initialMeasurement, messages, updateMonitoredAspectList]);

  const handleObservationMessage = React.useCallback((topic, message) => {
    try {
      const observation = JSON.parse(message);

      if (!observation.requestId) {
        return;
      }

      const newObservation = {
        requestId: observation.requestId,
        value: observation.value,
        aggregationId: observation.aggregationId || 0,
        timestamp: observation.timestamp || Date.now(),
        sensorList: observation.sensor_list || [],
      };

      store.dispatch({
        type: 'ADD_OBSERVATION',
        observation: newObservation,
      });

      showToast('New observation received', 'success', 'observation');

      updateMonitoredAspectList();

    } catch (error) {
      console.error('Error processing observation message:', error);
    }
  }, [showToast, updateMonitoredAspectList]);

  const getMonitoredAspectList = React.useCallback(() => {
    let monitoredAspects = [];

    for (let response of responseList) {
      if (response && response.grouping) {
        let exists = monitoredAspects.some(aspect =>
          aspect && aspect.grouping &&
          JSON.stringify(Object.keys(aspect.grouping).sort()) ===
          JSON.stringify(Object.keys(response.grouping).sort())
        );

        if (!exists) {
          monitoredAspects.push(response);
        }
      }
    }

    if (monitoredAspects.length === 0 && observationList.length > 0) {
      const requestGroups = {};
      for (let obs of observationList) {
        if (obs && obs.requestId) {
          if (!requestGroups[obs.requestId]) {
            requestGroups[obs.requestId] = [];
          }
          requestGroups[obs.requestId].push(obs);
        }
      }

      if (Object.keys(requestGroups).length > 0) {
        for (const requestId of Object.keys(requestGroups)) {
          const request = requestList.find(req => req.uuid === requestId);

          const syntheticResponse = {
            grouping: {
              [requestId]: {
                'aggregation1': {
                  'sensor_list': requestGroups[requestId].reduce((acc, obs) => {
                    return acc.concat(obs.sensorList || []);
                  }, []),
                },
              },
            },
          };

          monitoredAspects.push(syntheticResponse);

          if (!request) {
            const observations = requestGroups[requestId];
            if (observations.length > 0) {
              const latestObs = observations[observations.length - 1];

              const syntheticRequest = {
                uuid: requestId,
                timestamp: latestObs.timestamp || Date.now(),
                featureOfInterest: latestObs.type || 'Unknown',
                location: 'External',
                threshold: latestObs.value || '0',
                unitOfMeasurement: 'unit',
                deleted: false,
                status: 'active',
                isExternal: true,
              };

              store.dispatch({
                type: 'ADD_REQUEST',
                request: syntheticRequest,
              });
            }
          }
        }
      }
    }

    if (monitoredAspects.length === 0 && requestList.length > 0) {
      const activeRequests = requestList.filter(req => !req.deleted);

      if (activeRequests.length > 0) {
        const featureGroups = {};
        for (const req of activeRequests) {
          const feature = req.featureOfInterest || 'unknown';
          if (!featureGroups[feature]) {
            featureGroups[feature] = [];
          }
          featureGroups[feature].push(req);
        }

        for (const feature of Object.keys(featureGroups)) {
          const requests = featureGroups[feature];
          const grouping = {};

          for (const req of requests) {
            grouping[req.uuid] = {
              'aggregation1': {
                'sensor_list': [],
              },
            };
          }

          monitoredAspects.push({ grouping });
        }
      }
    }

    return monitoredAspects;
  }, [responseList, observationList, requestList]); 

  const manualRefreshAspects = () => {
    updateMonitoredAspectList();
  };

  const getMonitoredAspectListText = (requestId) => {
    if (!requestId) {
      console.error('Invalid requestId passed to getMonitoredAspectListText');
      return null;
    }

    const request = requestList.find(req => req.uuid === requestId);

    if (request) {
      try {
        if (request.featureOfInterest && request.location &&
            request.threshold && request.unitOfMeasurement) {

          let monitoredAspectListItem = messages.monitoredAspectListItem;

          monitoredAspectListItem = monitoredAspectListItem
            .replace('$', () => request.featureOfInterest)
            .replace('$', () => request.location)
            .replace('$', () => request.threshold)
            .replace('$', () => request.unitOfMeasurement);

          return {
            item: monitoredAspectListItem,
            isExternal: request.isExternal,
          };
        } else {
          return {
            item: `${request.featureOfInterest || 'Unknown'} (${requestId.substring(0, 8)}...)`,
            isExternal: request.isExternal,
          };
        }
      } catch (err) {
        console.error('Error formatting monitored aspect text:', err);
      }
    } else {
      return {
        item: `Request ${requestId.substring(0, 8)}...`,
        isExternal: false,
      };
    }
  };

  const handleFileBasedRequest = async (request) => {
    if (!measurementState.pickedFileURI) {
      throw new Error('No file selected');
    }

    try {
      const fileContent = await RNFS.readFile(measurementState.pickedFileURI, 'utf8');

      // Log the first part of the file for debugging
      console.log('File content preview:', fileContent.substring(0, 300));

      const parseResult = ServiceRequestParser.parseServiceDescription(
        fileContent,
        measurementState.pickedFileName
      );

      if (!parseResult || !parseResult.success) {
        throw new Error('Failed to parse service file: ' + (parseResult?.message || 'Unknown error'));
      }

      let measurementType = request.featureOfInterest;
      
      if (fileContent.toLowerCase().includes('temperature') || 
          fileContent.toLowerCase().includes('celsius') || 
          fileContent.toLowerCase().includes('°c')) {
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
        
        setMeasurementState(prev => ({
          ...prev,
          selectedMeasurementType: measurementType
        }));
      }

      const serviceRequest = {
        ...request,
        serviceDescription: parseResult.data,
        fileName: measurementState.pickedFileName,
        isFileBasedRequest: true
      };

      return serviceRequest;
    } catch (error) {
      console.error('File processing error:', error);
      throw new Error('Error processing file: ' + (error.message || 'Unknown error'));
    }
  };

  const handleMqttRequest = async (request) => {
    if (!MQTTClientService.mqtt || !MQTTClientService.mqtt.isConnected()) {
      const err = new Error("Couldn't reach MQTT broker—please check your connection.");
      err.code = 'BROKER_UNAVAILABLE';
      throw err;
    }

    const topic = Constants.constants.OBSERVATION_REQUEST_TOPIC || 'service/create';
    if (!topic) {
      throw new Error('Invalid MQTT configuration (missing topic)');
    }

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
        measurementState.selectedDomain,
        messages
      )?.get(measurementState.selectedDomainDetail);
    }

    if (measurementState.selectedMonitoringAspect) {
      message.monitoringAspect = monitoringAspectSentenceTypes.get(measurementState.selectedMonitoringAspect);
      message.monitoringAspectDetail = MeasurementUnitService.getMonitoringAspectMapByType(
        measurementState.selectedMonitoringAspect,
        messages
      )?.get(measurementState.selectedMonitoringAspectDetail);
    }

    try {
      const success = await MQTTClientService.send(topic, JSON.stringify(message));

      if (!success) {
        throw new Error('Failed to send MQTT request');
      }

      return success;
    } catch (error) {
      throw new Error(`Failed to send MQTT request: ${error.message || 'Unknown error'}`);
    }
  };

  const showSubmissionResult = (success, message) => {
    setSubmissionResult({
      success,
      message,
    });
    setSubmissionResultModalVisible(true);
  };

  const submit = async () => {
    setHasSubmitted(false);
    toastQueueRef.current = [];

    // Skip measurement type validation if importing from file
    if (!measurementState.serviceRequestViaFile && !measurementState.selectedMeasurementType) {
      showSubmissionResult(false, 'Please select a measurement type');
      return;
    }

    if (!measurementState.threshold) {
      showSubmissionResult(false, 'Please enter a threshold value');
      return;
    }

    const thresholdValue = parseFloat(measurementState.threshold);
    if (isNaN(thresholdValue)) {
      showSubmissionResult(false, 'Please enter a valid numeric threshold value');
      return;
    }

    if (measurementState.serviceRequestViaFile &&
        (!measurementState.pickedFileURI || measurementState.pickedFileName === messages.fileNotSelected)) {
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
        // For file-based requests, handleFileBasedRequest will return an enhanced request
        processedRequest = await handleFileBasedRequest(request);
        if (processedRequest) {
          success = true;
        }
      } else {
        try {
          success = await handleMqttRequest(request);
        } catch (mqttError) {
          if (mqttError.code === 'BROKER_UNAVAILABLE') {
            request.status = 'offline';
            success = true;

            if (!hasSubmitted) {
              ToastAndroid.show('Request saved offline. Will send when connection is restored.', ToastAndroid.SHORT);
              setHasSubmitted(true);
            }

            store.dispatch({
              type: 'ADD_REQUEST',
              request: request,
            });

            setSubmissionInProgress(false);
            return;
          } else {
            throw mqttError;
          }
        }
      }

      if (success) {
        store.dispatch({
          type: 'ADD_REQUEST',
          request: processedRequest, // Use the enhanced request with file data if applicable
        });

        setTimeout(() => {
          updateMonitoredAspectList();
        }, 100);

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

      if (error.code === 'BROKER_UNAVAILABLE') {
        showSubmissionResult(false, error.message);
      } else {
        showSubmissionResult(false, 'Error submitting request: ' + (error.message || 'Unknown error'));
        ToastAndroid.show('Error: ' + (error.message || 'Request failed'), ToastAndroid.SHORT);
      }
    } finally {
      setSubmissionInProgress(false);
    }
  };

  const renderMonitoredAspects = () => {
    const aspectCount = measurementState.monitoredAspectList.length;
    const activeObservationRequests = new Set(
      observationList
        .filter(obs => obs && obs.requestId)
        .map(obs => obs.requestId)
    );

    const totalRequests = aspectCount > 0 ?
      measurementState.monitoredAspectList.reduce((total, response) => {
        return response && response.grouping ? total + Object.keys(response.grouping).length : total;
      }, 0) :
      activeObservationRequests.size;

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Icon name="eye-outline" size={22} color={COLORS.blue} />
          <Text style={styles.cardTitle}>Active Service Requests</Text>

          {totalRequests > 0 && (
            <View style={styles.requestBadge}>
              <Text style={styles.requestBadgeText}>{totalRequests}</Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.refreshButton}
            onPress={manualRefreshAspects}
          >
            <Icon name="refresh" size={20} color={COLORS.blue} />
          </TouchableOpacity>
        </View>

        {aspectCount > 0 ? (
          <View style={styles.aspectsList}>
            {measurementState.monitoredAspectList.flatMap((response) =>
              Object.keys(response.grouping).map((requestId) => {
                const { item, isExternal } = getMonitoredAspectListText(requestId);
                return (
                  <RequestItem
                    key={requestId}
                    text={item}
                    isExternal={isExternal}
                    onDelete={() => deleteAspect(requestId)}
                  />
                );
              })
            )}
          </View>
        ) : activeObservationRequests.size > 0 ? (
          <View style={styles.aspectsList}>
            {Array.from(activeObservationRequests).map((requestId, index) => {
              const request = requestList.find(req => req.uuid === requestId);
              const displayText = request ?
                `${request.featureOfInterest || 'Unknown'} (${requestId.substring(0, 8)}...)` :
                `Request: ${requestId.substring(0, 8)}...`;

              return (
                <RequestItem
                  key={`obs-${index}`}
                  text={displayText}
                  isExternal={false}
                  onDelete={() => deleteAspect(requestId)}
                />
              );
            })}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyStateIconWrapper}>
              <Icon name="eye-off-outline" size={38} color={COLORS.blue + '80'} />
            </View>
            <Text style={styles.emptyStateTitle}>No Active Requests</Text>
            <Text style={styles.emptyStateDescription}>
              Service requests you submit will appear here
            </Text>
            <TouchableOpacity
              style={styles.emptyStateButton}
              onPress={manualRefreshAspects}
              activeOpacity={0.7}
            >
              <Icon name="refresh" size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.emptyStateButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderSubmissionResultModal = () => {
    const isSuccess = submissionResult.success;

    return (
      <Modal
        visible={submissionResultModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSubmissionResultModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.resultModalContainer}>
            <View style={styles.resultModalHeader}>
              <Icon
                name={isSuccess ? 'check-circle' : 'alert-circle'}
                size={24}
                color="#fff"
              />
              <Text style={styles.resultModalTitle}>
                {isSuccess ? 'Success' : 'Error'}
              </Text>
            </View>

            <View style={styles.resultModalContent}>
              <Text style={styles.resultModalMessage}>
                {submissionResult.message}
              </Text>
              {!isSuccess && (
                <Text style={styles.resultModalSubtext}>
                  Please check your input and try again.
                </Text>
              )}
            </View>

            <View style={styles.resultModalFooter}>
              <TouchableOpacity
                style={styles.resultModalButton}
                onPress={() => setSubmissionResultModalVisible(false)}
              >
                <Text style={styles.resultModalButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  const renderHowToModal = () => {
    return (
      <Modal
        animationType="fade"
        transparent={true}
        visible={howToModalVisible}
        onRequestClose={() => setHowToModalVisible(false)}
      >
        <View style={styles.howToModalOverlay}>
          <View style={styles.howToModalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.howToHeaderTitle}>How To Use Service Selection</Text>
              <TouchableOpacity
                onPress={() => setHowToModalVisible(false)}
                style={styles.modalCloseButton}
              >
                <Icon name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={styles.howToModalContentContainer}
              showsVerticalScrollIndicator={true}
            >
              <Text style={styles.howToDescription}>
                Configure and submit monitoring requests—choose a sensor and area, set thresholds or import definitions, and track active requests.
              </Text>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="thermometer" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Select Measurement Type</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Choose what you want to monitor (temperature, humidity, etc.) from the searchable dropdown. Active sensors are highlighted with a green indicator, allowing you to easily identify available sensors in your environment.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="map-marker-radius" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Define Area of Interest</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Select the scope of your monitoring: per device (individual sensor), per room (all sensors in a room), per floor (building level), or per building (entire facility). This helps in organizing and filtering your sensor data by location.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="gauge" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Set Threshold Value</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Enter a threshold value that will trigger alerts when exceeded. The unit of measurement will automatically update to match your selected sensor type (e.g., °C for temperature, % for humidity). This threshold determines when you'll receive notifications about important changes.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="file-import" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Import from File (Optional)</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  For advanced users: Check the "Import from File" box to upload service definitions from OWL, WSDL, or XML files. After checking the box, use the "Select File" button to browse your device for compatible service definition files. This feature allows for complex service configurations beyond the standard interface.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="send" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Submit Your Request</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  When all fields are properly configured, tap the "Submit Request" button to create your monitoring service. The app will send your request to the connected MQTT broker, which will then start collecting data according to your specifications. If offline, requests will be stored locally and sent when connection is restored.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="eye" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Active Service Requests</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Below the form, you'll see a list of all your active monitoring requests. For each request, you can view details like the sensor type, location, and threshold value. To delete a request, simply tap the trash icon. You can also pull down to refresh the list or use the refresh button if new requests don't appear immediately.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="connection" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Connection Status</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  At the top of the screen, you'll see your connection status. A green indicator means you're connected to the MQTT broker and can send requests immediately. A red indicator means you're offline - requests will be saved locally and synchronized when connection is restored.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="alert-circle-outline" size={24} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Troubleshooting</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  If your requests aren't being processed, check your connection status first. Make sure you've selected a valid measurement type and provided a proper threshold value. For file imports, ensure your file is in a supported format (OWL, WSDL, or XML) and contains valid service definitions.
                </Text>
              </View>
            </ScrollView>

            <View style={styles.howToModalFooter}>
              <TouchableOpacity
                style={styles.howToModalActionButton}
                onPress={() => setHowToModalVisible(false)}
              >
                <Text style={styles.howToModalButtonText}>Got It</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <>
      <SafeAreaView style={styles.container}>
        <View style={styles.headerWrapper}>
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <View style={styles.headerTitleRow}>
                <View style={styles.headerIconContainer}>
                  <Image source={require('../asset/image/describe.png')} style={styles.headerIcon} />
                </View>
                <Text style={styles.headerTitle}>{messages.describe || "Service Selection"}</Text>
              </View>
              <Text style={styles.headerSubtitle}>
                {messages.describePageDefinition || "Configure and monitor your service requests"}
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.statusCardContainer}>
            <View style={styles.statusCard}>
              <View style={styles.statusCardItem}>
                <View style={[
                  styles.connectionStatusIndicator,
                  { backgroundColor: mqttConnectionStatus.connected ? '#22c55e' : '#ef4444' },
                ]} />
                <Text style={styles.connectionStatusText}>
                  {mqttConnectionStatus.connected ? 'Connected' : 'Disconnected'}
                </Text>
              </View>
              <View style={styles.statusDivider} />
              <View style={styles.statusCardItem}>
                <Icon name="devices" size={16} color={COLORS.blue} style={styles.deviceCountIcon} />
                <Text style={styles.deviceCountText}>
                  {messages.deviceCount}: <Text style={styles.deviceCountNumber}>{deviceList.length}</Text>
                </Text>
              </View>
              {pendingDeleteRequests.length > 0 && (
                <>
                  <View style={styles.statusDivider} />
                  <View style={styles.statusCardItem}>
                    <Icon name="sync-off" size={16} color={COLORS.blue} style={styles.deviceCountIcon} />
                    <Text style={styles.pendingDeleteText}>
                      Pending deletes: <Text style={styles.pendingDeleteNumber}>{pendingDeleteRequests.length}</Text>
                    </Text>
                  </View>
                </>
              )}
            </View>
          </View>

          <View style={styles.formWrapper}>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Icon name="tune" size={22} color={COLORS.blue} />
                <Text style={styles.cardTitle}>Configure Request</Text>
              </View>

              <View style={styles.formContainer}>
                <View style={styles.searchPickerContainer}>
                  <FormInputGroup label="Select Measurement Type">
                    <StandardInputContainer
                      style={[
                        measurementState.selectedMeasurementType &&
                        sensorList.some(item => item.value === measurementState.selectedMeasurementType) ?
                        (isSensorActive(measurementState.selectedMeasurementType) ?
                          styles.activeSearchContainer :
                          styles.inactiveSearchContainer) :
                        null,
                        { overflow: 'visible' }
                      ]}
                    >
                      <SearchablePicker
                        items={sensorList}
                        placeholder={messages.search}
                        value={measurementState.selectedMeasurementType}
                        onValueChange={(value) => setMeasurementState(prev => ({ ...prev, selectedMeasurementType: value }))}
                        checkSensorActive={isSensorActive}
                        dropdownContainerStyle={styles.searchablePickerDropdown}
                        renderInPortal={true}
                        disableBelowPositioning={false}
                        absoluteDropdown={true}
                      />
                    </StandardInputContainer>
                  </FormInputGroup>
                </View>

                <FormInputGroup label="Area of Interest">
                  <StandardInputContainer>
                    <CustomDropdown
                      label="Select area..."
                      value={measurementState.areaOfInterest}
                      options={getAreaOfInterestList()}
                      onSelect={(value) => setMeasurementState(prev => ({ ...prev, areaOfInterest: value }))} />
                  </StandardInputContainer>
                </FormInputGroup>

                <FormInputGroup label="Threshold Value">
                  <StandardInputContainer>
                    <TextInput
                      style={styles.standardInput}
                      value={measurementState.threshold}
                      onChangeText={(text) => setMeasurementState(prev => ({ ...prev, threshold: text }))}
                      keyboardType="numeric" />
                    <Text style={styles.unitText}>{MeasurementUnitService.getUnitOfMeasurementByAspect(measurementState.selectedMeasurementType)}</Text>
                  </StandardInputContainer>
                </FormInputGroup>

                <View style={styles.fileImportOption}>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={() => setMeasurementState(prev => ({ ...prev, serviceRequestViaFile: !prev.serviceRequestViaFile }))}
                  >
                    <View style={[styles.checkbox, measurementState.serviceRequestViaFile && styles.checkboxChecked]}>
                      {measurementState.serviceRequestViaFile && (
                        <Icon name="check" size={16} color="#fff" />
                      )}
                    </View>
                    <Text style={styles.checkboxLabel}>Import from File</Text>
                  </TouchableOpacity>

                  {measurementState.serviceRequestViaFile && (
                    <>
                      <Text style={styles.fileImportNote}>
                        Pick an OWL or WSDL file describing a service
                      </Text>
                      <View style={styles.fileSelector}>
                        <TouchableOpacity
                          style={styles.fileSelectorButton}
                          onPress={() => setShowFileBrowser(true)}
                        >
                          <Icon name="file-upload" size={20} color="#fff" style={{ marginRight: 8 }} />
                          <Text style={styles.fileSelectorButtonText}>Select File</Text>
                        </TouchableOpacity>

                        {measurementState.pickedFileName !== messages.fileNotSelected && (
                          <View style={styles.selectedFile}>
                            <Text style={styles.selectedFileName} numberOfLines={1}>
                              {measurementState.pickedFileName}
                            </Text>
                          </View>
                        )}
                      </View>
                    </>
                  )}
                </View>
              </View>

              <TouchableOpacity
                style={styles.submitButton}
                activeOpacity={0.7}
                onPress={submit}
              >
                <Text style={styles.submitButtonText}>Submit Request</Text>
              </TouchableOpacity>
            </View>

            {renderMonitoredAspects()}
          </View>
        </ScrollView>

        {showFileBrowser && (
          <FileBrowser
            onFileSelect={(file) => {
              setMeasurementState(prev => ({
                ...prev,
                pickedFileName: file.name,
                pickedFileURI: file.path,
                showFileBrowser: false,
              }));
              setShowFileBrowser(false);
            }}
            onCancel={() => setShowFileBrowser(false)} />
        )}

        {submissionInProgress && (
          <View style={styles.loadingOverlay}>
            <View style={styles.loadingContainer}>
              <View style={styles.loadingIndicator}>
                <Animated.View style={styles.loadingCircle} />
              </View>
              <Text style={styles.loadingText}>Submitting request...</Text>
            </View>
          </View>
        )}

        {renderSubmissionResultModal()}
        {renderHowToModal()}

        <ToastNotification
          visible={toastVisible}
          message={toastMessage}
          type={toastType}
          onDismiss={handleToastDismiss} />

        <TouchableOpacity
          style={styles.fabHelpButton}
          onPress={() => setHowToModalVisible(true)}
        >
          <Icon name="help-circle-outline" size={24} color="#FFF" />
        </TouchableOpacity>

      </SafeAreaView>
      
      <View style={styles.bottomNavigationContainer}>
        <BottomNavigation 
          navigation={navigation}
          currentScreen="Describe"
          style={styles.bottomNavigation}
        />
      </View>
    </>
  );
}

const mapStateToProps = (state) => ({
  messages: state.language.messages,
  requestList: state.request.requestList,
  responseList: state.response.responseList,
  deviceList: state.device.deviceList,
  observationList: state.observation.observationList,
});

const mapDispatchToProps = {};

export default connect(mapStateToProps, mapDispatchToProps)(Describe);

const styles = EStyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    position: 'relative',
  },
  headerWrapper: {
    backgroundColor: COLORS.blue,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
    position: 'relative',
    zIndex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
    height: 'auto',
    flex: 0,
    position: 'relative',
  },
  headerContent: {
    alignItems: 'center',
    width: '100%',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  headerIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerIcon: {
    width: 28,
    height: 28,
    resizeMode: 'contain',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 4,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  headerSubtitle: {
    fontSize: 16,
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 0,
    includeFontPadding: false,
    opacity: 0.9,
  },
  content: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    marginTop: 0,
    position: 'relative',
    zIndex: 1, // Lower z-index than form elements
  },
  contentContainer: {
    padding: 16,
    paddingTop: 10,
    paddingBottom: 80,
    backgroundColor: '#f5f5f5',
  },
  formWrapper: {
    width: '100%',
    position: 'relative',
    zIndex: 1,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 2,
    zIndex: 1, // Add this to ensure proper stacking
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.blue + '20',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.blue,
    marginLeft: 12,
    flex: 1,
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.light_blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  requestBadge: {
    backgroundColor: COLORS.blue,
    borderRadius: 12,
    height: 24,
    minWidth: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  requestBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  aspectsList: {
    paddingVertical: 12,
    paddingHorizontal: 0,
  },
  formContainer: {
    marginBottom: 8,
    zIndex: 9999,
    position: 'relative',
    overflow: 'visible',
  },
  inputGroup: {
    marginBottom: 16,
    position: 'relative',
    zIndex: 3,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 8,
  },
  standardInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.blue + '40',
    height: 48,
    paddingHorizontal: 12,
    position: 'relative',
    zIndex: 9990,
    overflow: 'visible',
  },
  standardInput: {
    height: '100%',
    fontSize: 15,
    color: COLORS.blue,
    padding: 0,
    flex: 1,
  },
  unitText: {
    fontSize: 14,
    color: COLORS.blue,
    marginLeft: 'auto',
    marginRight: 4,
  },
  fileImportOption: {
    marginTop: 8,
  },
  checkboxRow: {
    flexDirection:'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: COLORS.blue,
  },
  checkboxLabel: {
    fontSize: 15,
    color: COLORS.blue,
    fontWeight: '500',
  },
  fileSelector: {
    marginTop: 12,
  },
  fileSelectorButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  fileSelectorButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  selectedFile: {
    marginTop: 12,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.blue + '30',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue + '08',
    position: 'relative',
    zIndex: 20,
  },
  selectedFileName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.blue,
  },
  submitButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
  },
  emptyStateIconWrapper: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.light_blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 8,
  },
  emptyStateDescription: {
    fontSize: 14,
    color: COLORS.blue + '90',
    textAlign: 'center',
    marginBottom: 20,
    maxWidth: '80%',
  },
  emptyStateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  emptyStateButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  statusCardContainer: {
    marginTop: 2,
    marginBottom: 8,
  },
  statusCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
    height: 32,
    alignItems: 'center',
  },
  statusCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  statusDivider: {
    width: 1,
    height: '60%',
    backgroundColor: COLORS.blue + '30',
    alignSelf: 'center',
  },
  connectionStatusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  connectionStatusText: {
    fontSize: 13,
    color: COLORS.blue,
    fontWeight: '500',
  },
  deviceCountIcon: {
    marginRight: 6,
    fontSize: 14,
  },
  deviceCountText: {
    fontSize: 13,
    color: COLORS.blue,
  },
  deviceCountNumber: {
    fontWeight: 'bold',
  },
  pendingDeleteText: {
    fontSize: 13,
    color: COLORS.blue,
  },
  pendingDeleteNumber: {
    fontWeight: 'bold',
  },
  fabHelpButton: {
    position: 'absolute',
    right: 16,
    bottom: 80,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.blue,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.27,
    shadowRadius: 4.65,
    zIndex: 999,
  },
  howToHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#ffffff',
    flex: 1,
    paddingRight: 10,
  },
  howToModalContentContainer: {
    padding: 24,
    paddingBottom: 16,
  },
  howToDescription: {
    fontSize: 16,
    color: '#2C3E50',
    marginBottom: 22,
    lineHeight: 24,
    fontWeight: '400',
  },
  howToSectionCard: {
    backgroundColor: COLORS.light_blue,
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.blue + '40',
  },
  howToSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  howToSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.blue,
    marginLeft: 10,
  },
  howToSectionText: {
    fontSize: 15,
    color: '#2C3E50',
    lineHeight: 22,
    fontWeight: '400',
  },
  howToModalFooter: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.blue + '20',
    backgroundColor: '#f5f7fa',
  },
  howToModalActionButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  howToModalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  howToModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  howToModalContainer: {
    width: '90%',
    maxHeight: '85%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 24,
  },
  modalHeader: {
    backgroundColor: COLORS.blue,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalCloseButton: {
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  loadingContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    width: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  loadingIndicator: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    borderColor: COLORS.blue + '30',
    borderTopColor: COLORS.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  loadingText: {
    color: COLORS.blue,
    fontSize: 16,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  resultModalContainer: {
    width: '90%',
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  resultModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: COLORS.blue,
  },
  resultModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginLeft: 12,
    flex: 1,
  },
  resultModalContent: {
    padding: 24,
  },
  resultModalMessage: {
    fontSize: 16,
    color: '#2c3e50',
    marginBottom: 12,
    lineHeight: 24,
  },
  resultModalSubtext: {
    fontSize: 14,
    color: '#7f8c8d',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  resultModalFooter: {
    borderTopWidth: 1,
    borderTopColor: '#ecf0f1',
    padding: 16,
    alignItems: 'flex-end',
  },
  resultModalButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
  },
  resultModalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomNavigationContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 8,
    zIndex: 50, // Lower than form elements
  },
  bottomNavigation: {
    width: '100%',
  },
  formInputGroup: {
    marginBottom: 16,
    position: 'relative',
    zIndex: 9999, // Extremely high z-index
  },
  searchPickerContainer: {
    zIndex: 9999,
    position: 'relative', 
    overflow: 'visible',
    marginBottom: 16,
  },
  searchablePickerDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: COLORS.blue + '40',
    borderRadius: 8,
    marginTop: 4,
    maxHeight: 200,
    zIndex: 99999,
    elevation: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    borderStyle: 'solid',
  },
});