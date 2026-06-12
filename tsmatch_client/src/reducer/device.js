/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Redux reducer for managing device/sensor state.
 */

const initialState = {
    deviceList: []
  };
  
  /**
   * Handles add/remove operations on the list of devices in the Redux store.
   */
  const device = (state = initialState, action) => {
    switch (action.type) {
      case 'ADD_DEVICE': {
        // Avoid adding duplicates (based on objectId and source)
        const exists = state.deviceList.some(
          device =>
            device.objectId === action.device.objectId &&
            device.source === action.device.source
        );
        if (!exists) {
          return {
            deviceList: [...state.deviceList, action.device]
          };
        }
        return state;
      }
  
      case 'UPDATE_DEVICE': {
        return {
          deviceList: state.deviceList.map(device =>
            device.objectId === action.objectId && device.source === action.source
              ? { ...device, description: action.description }
              : device
          )
        };
      }

      case 'REMOVE_DEVICE': {
        const updatedList = state.deviceList.filter(
          device =>
            !(device.objectId === action.device.objectId &&
              device.source === action.device.source)
        );
        return {
          deviceList: updatedList
        };
      }

      case 'RESET_DEVICES':
        return { deviceList: [] };

      default:
        return state;
    }
  };
  
  export default device;
  