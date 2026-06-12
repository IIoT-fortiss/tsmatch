/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Web port of DeviceService — no React Native icon imports.
 */

import store from '../store/index.js';

export default class DeviceService {
  /**
   * Extract location string from a device object.
   * @param {Object} device
   * @returns {string}
   */
  static getLocationTextFromDeviceDefinition(device) {
    if (!device || !device.location) return 'Unknown location';
    try {
      const loc = device.location;
      if (typeof loc === 'string') return loc;
      let locationString = '';
      if (loc.building) {
        locationString += 'Building: ' + loc.building.name;
        if (loc.building.address) locationString += ': ' + loc.building.address;
      }
      if (loc.floor !== undefined) locationString += ' Floor: ' + loc.floor;
      if (loc.room !== undefined) locationString += ' Room: ' + loc.room;
      return locationString || JSON.stringify(loc);
    } catch (e) {
      return String(device.location);
    }
  }

  /**
   * Store a discovered device in Redux.
   * @param {Object} payload
   */
  static storeDevice(payload) {
    if (!payload || !payload.sensor) {
      console.warn('[DeviceService] unexpected discovery payload shape:', JSON.stringify(payload)?.slice(0, 300));
      return;
    }

    const source = payload.sensor.source
      ? payload.sensor.source
      : payload.sensor.thing_objectId;

    const currentDevices = store.getState().device.deviceList;
    const exists = currentDevices.find(
      (d) => d.objectId === payload.sensor.objectId && d.source === source
    );

    if (exists) {
      if (payload.sensor.description && exists.description !== payload.sensor.description) {
        store.dispatch({
          type: 'UPDATE_DEVICE',
          objectId: payload.sensor.objectId,
          source,
          description: payload.sensor.description,
        });
      }
      return;
    }

    console.log('New sensor discovered:', payload.sensor.name, '-', payload.sensor.objectId, '-', source);

    const device = {
      name: payload.sensor.name,
      thing: payload.sensor.thing_name,
      location: payload.location,
      unit: payload.sensor.unitOfMeasurement_name,
      description: payload.sensor.description,
      objectId: payload.sensor.objectId,
      source: source,
    };

    store.dispatch({ type: 'ADD_DEVICE', device });
  }
}
