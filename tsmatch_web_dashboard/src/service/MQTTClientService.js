/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Web port of MQTTClientService.
 * Changes from mobile version:
 *  - react-native-uuid → crypto.randomUUID()
 *  - store import: '../store/index.js'
 *  - No AsyncStorage refs
 *  - No ThresholdNotificationService
 */

import mqtt from 'mqtt';
import Constants from '../constant/constants.js';
import store from '../store/index.js';
import DeviceService from './DeviceService.js';
import AspectService from './AspectService.js';
import * as DataAggregationUtils from '../utils/DataAggregationUtils.js';
import { generateUUID } from '../utils/FormatUtils.js';

export default class MQTTClientService {
  static observationsByRequest = {};
  static observationLogTimer = null;
  static lastResubmitTime = {};
  static sendFitIoTStartOnConnect = false;

  static mqtt = null;
  static QOS = 1;   // QoS 2 is too heavy over WebSocket; 1 is sufficient
  static RETAIN = false;
  static reconnectTimer = null;
  static connectionTimer = null;

  static userCreatedRequests = new Set();
  static deletedRequestIds = new Set();
  static DELETED_IDS_KEY = 'tsmatch_deleted_ids';
  static sensorFeatureMap = {};
  static alertCooldowns = {}; // { [ruleId]: lastFiredAt }
  static ALERT_COOLDOWN_MS = 60000; // min ms between repeated fires for the same rule

  static aggregationBuckets = {};
  static aggregationTimer = null;
  static AGGREGATION_INTERVAL = 10000;
  static detailedLogging = false;

  static extractFeatureFromName(name) {
    if (!name) return '';
    const lower = name.toLowerCase();
    if (lower.includes('temperature') || lower.includes('temp')) return 'Temperature';
    if (lower.includes('humidity') || lower.includes('humid')) return 'Humidity';
    if (lower.includes('co2') || lower.includes('carbon')) return 'CO2';
    if (lower.includes('sound') || lower.includes('noise')) return 'Sound';
    if (lower.includes('particulate') || lower.includes('dust') || lower.includes('pm')) return 'Particulate';
    if (lower.includes('pressure')) return 'Pressure';
    if (lower.includes('light') || lower.includes('lux')) return 'Light';
    if (lower.includes('occupancy') || lower.includes('presence')) return 'Occupancy';
    return '';
  }

  static markDeleted(uuid) {
    this.deletedRequestIds.add(uuid);
    delete this.aggregationBuckets[uuid];
    this.userCreatedRequests.delete(uuid);
    try {
      localStorage.setItem(this.DELETED_IDS_KEY, JSON.stringify([...this.deletedRequestIds]));
    } catch (_) {}
  }

  static loadDeletedIds() {
    try {
      const arr = JSON.parse(localStorage.getItem(this.DELETED_IDS_KEY) || '[]');
      arr.forEach((id) => this.deletedRequestIds.add(id));
    } catch (_) {}
  }

  static setDetailedLogging(enabled) {
    this.detailedLogging = !!enabled;
  }

  static connect() {
    if (this.mqtt) {
      if (this.mqtt.connected) {
        console.log('MQTTClientService: already connected, skipping new connect');
        store.dispatch({ type: 'BROKER_CONNECTED' });
        return true;
      }
      if (this.mqtt.reconnecting) {
        // mqtt.js is already attempting reconnect — do not spawn a second client
        console.log('MQTTClientService: reconnect in progress, skipping');
        return true;
      }
      // Stale/dead client — end it before creating a fresh one
      try { this.mqtt.end(true); } catch (_) {}
      this.mqtt = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer);
      this.connectionTimer = null;
    }

    const host = Constants.constants.BROKER_URL;
    const port = parseInt(Constants.constants.BROKER_PORT, 10);

    if (!host || !port) {
      console.log('MQTT connection skipped - no valid broker configuration');
      return false;
    }

    try {
      const clientID = ('web-' + Date.now() + '-' + Math.random().toString(36).slice(2)).slice(0, 23);
      const brokerUrl = `ws://${host}:${port}/mqtt`;

      const connectOpts = {
        clientId: clientID,
        clean: true,
        reconnectPeriod: 5000,  // retry faster after disconnect
        keepalive: 30,          // 30 s PING keeps WebSocket alive through NAT timeouts
        connectTimeout: 30000,
        protocolVersion: 4,
      };

      if (Constants.constants.BROKER_USERNAME) {
        connectOpts.username = Constants.constants.BROKER_USERNAME;
        connectOpts.password = Constants.constants.BROKER_PASSWORD;
      }

      const instance = mqtt.connect(brokerUrl, connectOpts);
      this.mqtt = instance;

      // Use closure + identity check so orphaned instances can't dispatch events
      instance.on('connect', () => {
        if (this.mqtt !== instance) return;
        this.onMQTTSuccess();
      });
      instance.on('close', () => {
        if (this.mqtt !== instance) return;
        this.onMQTTLost();
      });
      instance.on('error', (err) => {
        if (this.mqtt !== instance) return;
        this.onMQTTFailure(err);
      });
      instance.on('message', (topic, payload) => {
        if (this.mqtt !== instance) return;
        const message = {
          destinationName: topic,
          payloadString: payload.toString(),
        };
        this.onMQTTMessageArrived(message);
      });

      this.startObservationLogging();
      this.startDataAggregation();

      return true;
    } catch (err) {
      console.error('Could not create MQTT client:', err);
      return false;
    }
  }

  static onMQTTSuccess = () => {
    console.log('Connected to broker.');
    store.dispatch({ type: 'BROKER_CONNECTED' });
    if (this.sendFitIoTStartOnConnect) {
      this.sendFitIoTStartOnConnect = false;
      this.sendFitIoTCommand('start');
    }

    const topics = [
      Constants.constants.DISCOVERY_TOPIC,
      Constants.constants.DEADVERTISE_TOPIC,
      Constants.constants.RESPONSE_TOPIC,
      Constants.constants.OBSERVATION_TOPIC,
      Constants.constants.RAW_OBSERVATION_TOPIC,
      Constants.constants.DISCOVERY_ALL_RESPONSE_TOPIC,
      Constants.constants.OBSERVATION_REQUEST_TOPIC,
      Constants.constants.FITIOT_STATUS_TOPIC,
      // Native Coaty channel observations — used to detect active sensors
      // Must use +/+ (full levels) — CHN:+ is invalid MQTT wildcard syntax
      `coaty/3/${Constants.constants.COATY_NAMESPACE}/+/+`,
    ];

    // mDNS mode: also subscribe to retained WoT Thing Descriptions
    if (Constants.constants.DISCOVERY_MODE === 'mdns') {
      topics.push('tsdiscovery/td/+');
    }

    let confirmed = 0;
    topics.forEach((topic) => {
      if (!topic) {
        confirmed++;
        return;
      }
      console.log('Subscribe to channel:', topic);
      this.mqtt.subscribe(topic, { qos: this.QOS }, () => {
        confirmed++;
        if (confirmed === topics.length) {
          store.dispatch({ type: 'RESET_DEVICES' });
          this.send(Constants.constants.DISCOVERY_ALL_TOPIC, '{}');
        }
      });
    });
  };

  static onMQTTLost = () => {
    console.log('MQTT connection lost');
    store.dispatch({ type: 'BROKER_DISCONNECTED' });
  };

  static onMQTTFailure = (err) => {
    console.log('MQTT error:', err);
    store.dispatch({ type: 'BROKER_DISCONNECTED' });
  };

  static subscribeChannel(channel = null) {
    console.log('Subscribe to channel:', channel);
    if (!this.mqtt || !this.mqtt.connected || !channel) {
      return;
    }
    this.mqtt.subscribe(channel, { qos: this.QOS });
  }

  static send(channel = null, payload) {
    console.log('Publish data to channel:', channel, '<--', typeof payload === 'string' ? payload.slice(0, 100) : payload);

    if (channel === Constants.constants.OBSERVATION_REQUEST_TOPIC) {
      try {
        const payloadObj = typeof payload === 'string' ? JSON.parse(payload) : payload;
        if (payloadObj && payloadObj.uuid) {
          this.userCreatedRequests.add(payloadObj.uuid);
          console.log('Tracking your request:', payloadObj.uuid);
        }
      } catch (e) {
        console.error('Error parsing request payload:', e);
      }
    }

    if (!this.mqtt || !this.mqtt.connected || !channel || payload === undefined || payload === null) {
      return false;
    }

    try {
      const msgStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
      this.mqtt.publish(channel, msgStr, { qos: this.QOS, retain: this.RETAIN });
      return true;
    } catch (e) {
      console.error('Error publishing message:', e);
      return false;
    }
  }

  static close() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer);
      this.connectionTimer = null;
    }

    let wasConnected = false;
    if (this.mqtt) {
      try {
        wasConnected = this.mqtt.connected;
        this.mqtt.end(true);
      } catch (e) {
        console.log('Error disconnecting client:', e);
      }
    }

    this.mqtt = null;
    store.dispatch({ type: 'BROKER_DISCONNECTED' });
    console.log(wasConnected ? 'MQTT Broker connection closed' : 'MQTT client cleaned up');

    if (this.observationLogTimer) {
      clearInterval(this.observationLogTimer);
      this.observationLogTimer = null;
      this.observationsByRequest = {};
    }

    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
      this.aggregationTimer = null;
      this.aggregationBuckets = {};
    }

    return true;
  }

  static onMQTTMessageArrived = (message) => {
    const topic = message.destinationName;

    // Coaty native channel observations — suppress noisy per-message logging
    const isCoatyChannel = topic.startsWith('coaty/') && topic.includes('/CHN:');
    if (!isCoatyChannel) {
      console.log('[MQTT IN]', topic, message.payloadString?.slice(0, 200));
    }

    let payload;
    try {
      payload = JSON.parse(message.payloadString);
    } catch (e) {
      console.log('[MQTT] non-JSON on', topic);
      return;
    }

    // Mark sensor active and route observations only to existing user-created requests
    if (isCoatyChannel) {
      const sensorId = payload?.object?.parentObjectId;
      const result = payload?.object?.result;
      if (sensorId && result != null) {
        store.dispatch({ type: 'MARK_SENSOR_ACTIVE', sensorId, timestamp: Date.now() });

        const detectedFeature = this.extractFeatureFromName(payload.object.name || '');
        if (detectedFeature) this.sensorFeatureMap[sensorId] = detectedFeature;

        if (detectedFeature) {
          const userRequests = store.getState().request.requestList.filter(
            (r) => !r.isExternal && !r.deleted && !this.deletedRequestIds.has(r.uuid)
          );
          const d = detectedFeature.toLowerCase();
          for (const req of userRequests) {
            const f = (req.featureOfInterest || '').toLowerCase();
            if (!f.includes(d) && !d.includes(f)) continue;
            if (!this.aggregationBuckets[req.uuid]) {
              this.aggregationBuckets[req.uuid] = [];
            }
            this.aggregationBuckets[req.uuid].push({
              requestId: req.uuid,
              value: result,
              results: result,
              deviceId: sensorId,
              featureOfInterest: detectedFeature,
              location: req.location || '',
              timestamp: payload.object.phenomenonTime || Date.now(),
            });
            if (this.aggregationBuckets[req.uuid].length > 100) {
              this.aggregationBuckets[req.uuid].shift();
            }
          }
        }
      }
      return;
    }

    if (topic === Constants.constants.OBSERVATION_TOPIC) {
      if (payload.value !== undefined) {
        payload.value = Math.round(payload.value * 100) / 100;
        payload.results = payload.value;
      } else {
        // Engine may use 'results' or 'result' instead of 'value'
        const fallback = payload.results ?? payload.result;
        if (fallback !== undefined) {
          const rv = parseFloat(fallback);
          if (!isNaN(rv)) {
            payload.value = Math.round(rv * 100) / 100;
            payload.results = payload.value;
          }
        }
      }
      if (!payload.timestamp) {
        payload.timestamp = Date.now();
      }

      if (!payload.requestId) {
        const fallback = payload.uuid || payload.request_id || payload.requestUuid;
        if (!fallback) {
          console.warn('[MQTT] observation dropped — no requestId or uuid');
          return;
        }
        payload.requestId = fallback;
      }

      const knownRequests = store.getState().request.requestList.map((r) => r.uuid);
      if (!knownRequests.includes(payload.requestId)) {
        console.warn('[MQTT] observation requestId not in requestList:', payload.requestId);
      }

      if (payload.requestId && !this.deletedRequestIds.has(payload.requestId)) {
        if (!this.aggregationBuckets[payload.requestId]) {
          this.aggregationBuckets[payload.requestId] = [];
        }
        this.aggregationBuckets[payload.requestId].push({ ...payload });
        if (this.aggregationBuckets[payload.requestId].length > 100) {
          this.aggregationBuckets[payload.requestId].shift();
        }

        if (this.userCreatedRequests.has(payload.requestId)) {
          if (!this.observationsByRequest[payload.requestId]) {
            this.observationsByRequest[payload.requestId] = [];
          }
          this.observationsByRequest[payload.requestId].push({ ...payload });
          if (this.observationsByRequest[payload.requestId].length > 100) {
            this.observationsByRequest[payload.requestId].shift();
          }
        }
      }
      return;
    }

    if (topic === Constants.constants.RAW_OBSERVATION_TOPIC) {
      const sensorId = payload.sensorId;
      const result = payload.result;
      if (!sensorId || result === undefined) {
        console.warn('[RAW OBS] dropped — missing sensorId or result');
        return;
      }
      store.dispatch({ type: 'MARK_SENSOR_ACTIVE', sensorId, timestamp: Date.now() });
      console.log('[RAW OBS] sensorId=', sensorId, 'result=', result);
      const detectedFeature = this.extractFeatureFromName(payload.name);
      if (detectedFeature) this.sensorFeatureMap[sensorId] = detectedFeature;

      const responseList = store.getState().response.responseList;
      let matched = false;
      for (const response of responseList) {
        if (!response.grouping) continue;
        for (const [requestId, groups] of Object.entries(response.grouping)) {
          for (const group of Object.values(groups)) {
            if (group && group.sensor_list && group.sensor_list.includes(sensorId)) {
              if (!this.aggregationBuckets[requestId]) {
                this.aggregationBuckets[requestId] = [];
              }
              this.aggregationBuckets[requestId].push({
                requestId,
                value: result,
                results: result,
                deviceId: sensorId,
                location: group.location || 'unknown',
                timestamp: Date.now(),
              });
              console.log('[RAW OBS] routed sensorId=', sensorId, '→ requestId=', requestId.slice(0, 8));
              matched = true;
              break;
            }
          }
          if (matched) break;
        }
        if (matched) break;
      }

      if (!matched) {
        const now = Date.now();
        const state = store.getState();
        const unrespondedRequests = (state.request.requestList || []).filter(
          (r) =>
            !r.deleted &&
            !r.isExternal &&
            !this.deletedRequestIds.has(r.uuid) &&
            !(state.response.responseList || []).some(
              (resp) => resp.grouping && resp.grouping[r.uuid]
            )
        );
        for (const req of unrespondedRequests) {
          const lastTime = this.lastResubmitTime[req.uuid] || 0;
          if (now - lastTime > 60000) {
            this.lastResubmitTime[req.uuid] = now;
            const loc = (req.location || '')
              .split(' ')
              .map((w, i) => (i === 0 ? w : w.toLowerCase()))
              .join('-');
            const msg = {
              QuantityKind: req.featureOfInterest,
              featureOfInterest: req.featureOfInterest,
              unitOfMeasurement: req.unitOfMeasurement,
              threshold: req.threshold,
              creatorId: Constants.constants.CREATOR_ID || 'anonymous',
              location: loc,
              uuid: req.uuid,
              timestamp: req.timestamp,
            };
            this.send(Constants.constants.OBSERVATION_REQUEST_TOPIC, JSON.stringify(msg));
            console.log('[RAW OBS] auto-resubmit', req.uuid.slice(0, 8));
          }
        }
        const knownFeature = (this.sensorFeatureMap[sensorId] || '').toLowerCase();
        if (knownFeature) {
          const matchingReq = unrespondedRequests.find((r) => {
            const f = (r.featureOfInterest || '').toLowerCase();
            return f.includes(knownFeature) || knownFeature.includes(f);
          });
          if (matchingReq) {
            if (!this.aggregationBuckets[matchingReq.uuid]) {
              this.aggregationBuckets[matchingReq.uuid] = [];
            }
            this.aggregationBuckets[matchingReq.uuid].push({
              requestId: matchingReq.uuid,
              value: result,
              results: result,
              deviceId: sensorId,
              location: matchingReq.location || 'unknown',
              featureOfInterest: matchingReq.featureOfInterest,
              timestamp: now,
            });
            console.log('[RAW OBS] feature-fallback', knownFeature, '→', matchingReq.uuid.slice(0, 8));
          }
        }
      }
      return;
    }

    // WoT TD (mDNS mode): parse and synthesise Coaty-style DISCOVERY payload
    if (topic.startsWith('tsdiscovery/td/')) {
      try {
        const td = payload;
        const thingId = td.id || topic.split('/').pop();
        const thingName = td.title || thingId;
        const properties = td.properties || {};
        Object.entries(properties).forEach(([propKey, propDef]) => {
          const sensorId = `${thingId}:${propKey}`;
          DeviceService.storeDevice({
            sensor: {
              name:                   propDef.title || `${propKey} Sensor`,
              objectId:               sensorId,
              thing_objectId:         thingId,
              thing_name:             thingName,
              source:                 thingId,
              unitOfMeasurement_name: propDef.unit || '',
              description:            propDef.description || '',
              parentObjectId:         thingId,
            },
            location: {
              building: { name: 'FIT IoT-LAB', address: 'Grenoble, FR' },
              floor: 'testbed',
              room: thingId.split(':').pop(),
            },
          });
          console.log('[mDNS TD] registered', sensorId);
        });
      } catch (e) {
        console.error('[mDNS TD] parse error:', e);
      }
      return;
    }

    console.log('Received message on topic:', topic);

    switch (topic) {
      case Constants.constants.DISCOVERY_TOPIC:
        console.log('Sensor discovered:', payload);
        DeviceService.storeDevice(payload);
        break;

      case Constants.constants.DISCOVERY_ALL_RESPONSE_TOPIC:
        console.log('Sensor discovered (all response):', payload);
        DeviceService.storeDevice(payload);
        break;

      case Constants.constants.FITIOT_STATUS_TOPIC:
        store.dispatch({ type: 'UPDATE_FITIOT_STATUS', status: payload });
        break;

      case Constants.constants.DEADVERTISE_TOPIC:
        store.getState().device.deviceList.forEach((device) => {
          if (
            device.objectId === payload.objectId ||
            device.parentObjectId === payload.objectId
          ) {
            console.log('Device de-advertised:', device.name, '-', device.objectId);
            store.dispatch({ type: 'REMOVE_DEVICE', device });
          }
        });
        break;

      case Constants.constants.RESPONSE_TOPIC:
        AspectService.storeResponse(payload, store.getState().request.requestList);
        break;

      case Constants.constants.OBSERVATION_REQUEST_TOPIC:
        if (!Object.prototype.hasOwnProperty.call(payload, 'isExternal')) {
          if (!payload.uuid || !this.deletedRequestIds.has(payload.uuid)) {
            payload.isExternal = true;
            store.dispatch({ type: 'ADD_REQUEST', request: payload });
          }
        }
        break;

      default:
        break;
    }
  };

  static sendFitIoTCommand(command) {
    this.send(Constants.constants.FITIOT_COMMAND_TOPIC, JSON.stringify({ command }));
  }

  static async startFitIoTAdapter(host) {
    const port = parseInt(import.meta.env.VITE_FITIOT_CONTROL_PORT || '8765', 10);
    const url = `http://${host}:${port}/start`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        console.log('[FIT IoT] start sent via HTTP control endpoint');
        return true;
      }
    } catch (e) {
      console.warn('[FIT IoT] HTTP control endpoint not reachable:', e.message);
    }
    return false;
  }

  static rediscoverSensors() {
    if (!this.mqtt || !this.mqtt.connected) {
      this.connect();
      return;
    }
    store.dispatch({ type: 'RESET_DEVICES' });
    console.log('Manually triggering sensor discovery');
    this.send(Constants.constants.DISCOVERY_ALL_TOPIC, '{}');
  }

  static startObservationLogging() {
    if (this.observationLogTimer) {
      clearInterval(this.observationLogTimer);
    }
    this.observationsByRequest = {};

    this.observationLogTimer = setInterval(() => {
      const requestIds = Object.keys(this.observationsByRequest);
      const userRequestIds = requestIds.filter(
        (id) =>
          this.userCreatedRequests.has(id) ||
          store.getState().request.requestList.some((r) => r.uuid === id && r.featureOfInterest)
      );

      if (userRequestIds.length > 0) {
        console.group('YOUR SENSOR DATA - ' + new Date().toLocaleTimeString());
        userRequestIds.forEach((requestId) => {
          const observations = this.observationsByRequest[requestId];
          const request = store
            .getState()
            .request.requestList.find((r) => r.uuid === requestId);
          console.group(
            `REQUEST: ${requestId.substring(0, 8)}... - ${request?.featureOfInterest || 'Unknown'}`
          );
          console.log(
            'Total:',
            observations.length,
            '| Latest:',
            observations[observations.length - 1]?.value
          );
          console.groupEnd();
        });
        console.groupEnd();
      }
    }, 10000);
  }

  static startDataAggregation() {
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
    }
    this.aggregationBuckets = {};
    this.aggregationTimer = setInterval(() => {
      this.processAggregatedData();
    }, this.AGGREGATION_INTERVAL);
  }

  static processAggregatedData() {
    const bucketKeys = Object.keys(this.aggregationBuckets);
    if (bucketKeys.length > 0) {
      console.log(
        '[AGG] processing buckets:',
        bucketKeys.map((k) => `${k.slice(0, 8)}(${this.aggregationBuckets[k].length})`).join(', ')
      );
    }
    Object.keys(this.aggregationBuckets).forEach((requestId) => {
      const observations = this.aggregationBuckets[requestId];
      if (!observations || observations.length === 0) return;

      let request = store.getState().request.requestList.find((r) => r.uuid === requestId);

      const resolveFeature = (obs) => {
        const direct = obs.featureOfInterest || obs.QuantityKind;
        if (direct && direct !== 'Sensor') return direct;
        return (obs.sensor_list || []).map((id) => this.sensorFeatureMap[id]).find(Boolean) || '';
      };

      if (!request) {
        if (this.deletedRequestIds.has(requestId)) {
          this.aggregationBuckets[requestId] = [];
          return;
        }
        const sampleObs = observations[0];
        const feature = resolveFeature(sampleObs) || 'Sensor';
        request = {
          uuid: requestId,
          featureOfInterest: feature,
          location: sampleObs.location || '',
          unitOfMeasurement: sampleObs.unitOfMeasurement || '',
          isExternal: true,
          timestamp: Date.now(),
        };
        store.dispatch({ type: 'ADD_REQUEST', request });
        console.log('[AGG] auto-added external request:', requestId.slice(0, 8), 'feature:', feature);
      } else if (request.isExternal && (!request.featureOfInterest || request.featureOfInterest === 'Sensor')) {
        const feature = resolveFeature(observations[0]);
        if (feature) {
          store.dispatch({ type: 'UPDATE_REQUEST_FEATURE', requestId, featureOfInterest: feature });
          request = { ...request, featureOfInterest: feature };
        }
      }

      const sensorType = request.featureOfInterest || '';

      // Filter bucket to only observations from sensors matching this request's featureOfInterest.
      // The engine sends one OBSERVATION per sensor group (all types) under the same requestId;
      // mixing units (°C, %, ppm, dB, µg/m³) in one average produces nonsense.
      const relevantObs = observations.filter((obs) => {
        const ids = obs.sensor_list || [];
        if (ids.length === 0) return true;
        const detected = this.sensorFeatureMap[ids[0]] || '';
        if (!detected || !sensorType) return true;
        const r = sensorType.toLowerCase();
        const d = detected.toLowerCase();
        return r.includes(d) || d.includes(r);
      });
      const toAggregate = relevantObs.length > 0 ? relevantObs : observations;

      // Promote sensor_list[0] → deviceId so aggregateLocationData groups by sensor.
      const toAggregateWithId = toAggregate.map((obs) => ({
        ...obs,
        deviceId: obs.deviceId || (obs.sensor_list && obs.sensor_list[0]) || undefined,
      }));

      const aggregated = DataAggregationUtils.aggregateLocationData(
        toAggregateWithId,
        sensorType,
        this.AGGREGATION_INTERVAL,
        'sophisticated'
      );

      // Collect all sensor IDs: from deviceId (individual RAW_OBSERVATIONs) and
      // from sensor_list (engine-aggregated OBSERVATIONs listing all matched sensors).
      const sensorIds = new Set();
      toAggregateWithId.forEach(obs => {
        if (obs.deviceId) sensorIds.add(obs.deviceId);
        (obs.sensor_list || []).forEach(id => sensorIds.add(id));
      });
      if (sensorIds.size > (aggregated.sensorCount || 0)) {
        aggregated.sensorCount = sensorIds.size;
      }
      aggregated.sensorIds = [...sensorIds];

      aggregated.requestId = requestId;
      if (request.location) aggregated.location = request.location;
      if (request.featureOfInterest) aggregated.featureOfInterest = request.featureOfInterest;

      console.log(
        '[AGG] dispatching observation:',
        requestId.slice(0, 8),
        'value:',
        aggregated.value,
        'location:',
        aggregated.location
      );
      store.dispatch({ type: 'ADD_AGGREGATED_OBSERVATION', observation: aggregated });
      this.evaluateAlertRules(requestId, aggregated.value, request.featureOfInterest, aggregated.location);

      this.aggregationBuckets[requestId] = [];
    });
  }

  static evaluateAlertRules(requestId, value, featureOfInterest, location) {
    if (value === undefined || value === null || isNaN(value)) return;
    const rules = store.getState().alert?.rules || [];
    const now = Date.now();

    for (const rule of rules) {
      if (rule.muted) continue;

      // Cooldown: skip if this rule fired within the last minute
      if (now - (this.alertCooldowns[rule.id] || 0) < this.ALERT_COOLDOWN_MS) continue;

      // Feature must match (bidirectional substring, case-insensitive)
      const ruleFeature = (rule.featureOfInterest || '').toLowerCase();
      const obsFeature = (featureOfInterest || '').toLowerCase();
      const featureMatch =
        ruleFeature &&
        obsFeature &&
        (ruleFeature === obsFeature ||
          obsFeature.includes(ruleFeature) ||
          ruleFeature.includes(obsFeature));
      if (!featureMatch) continue;

      // If the rule was scoped to a specific request, that request must also match
      if (rule.requestId && rule.requestId !== requestId) continue;

      const v = parseFloat(value);
      const t = parseFloat(rule.threshold);
      let fired = false;
      if (rule.condition === 'above' && v > t) fired = true;
      if (rule.condition === 'below' && v < t) fired = true;
      if (rule.condition === 'equal' && Math.abs(v - t) <= 0.5) fired = true;

      if (fired) {
        this.alertCooldowns[rule.id] = now;
        store.dispatch({
          type: 'FIRE_ALERT',
          entry: {
            id: generateUUID(),
            ruleId: rule.id,
            requestId,
            featureOfInterest: featureOfInterest || rule.featureOfInterest,
            value: v,
            threshold: t,
            condition: rule.condition,
            severity: rule.severity,
            location: location || '',
            firedAt: now,
            acknowledged: false,
          },
        });
        console.warn(
          `[ALERT] ${rule.severity.toUpperCase()} — ${featureOfInterest} ${rule.condition} ${t} (got ${v})`
        );
      }
    }
  }
}
