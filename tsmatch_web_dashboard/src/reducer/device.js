/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for managing device/sensor state.
 */

const initialState = {
  deviceList: [],
};

const device = (state = initialState, action) => {
  switch (action.type) {
    case 'ADD_DEVICE': {
      const exists = state.deviceList.some(
        (d) =>
          d.objectId === action.device.objectId &&
          d.source === action.device.source
      );
      if (!exists) {
        return { deviceList: [...state.deviceList, action.device] };
      }
      return state;
    }

    case 'UPDATE_DEVICE': {
      return {
        deviceList: state.deviceList.map((d) =>
          d.objectId === action.objectId && d.source === action.source
            ? { ...d, description: action.description }
            : d
        ),
      };
    }

    case 'REMOVE_DEVICE': {
      return {
        deviceList: state.deviceList.filter(
          (d) =>
            !(
              d.objectId === action.device.objectId &&
              d.source === action.device.source
            )
        ),
      };
    }

    case 'RESET_DEVICES':
      return { deviceList: [] };

    default:
      return state;
  }
};

export default device;
