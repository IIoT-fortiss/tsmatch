/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for managing app-wide constants in state.
 */

const initialState = {
  constantsObject: {},
};

const constants = (state = initialState, action) => {
  switch (action.type) {
    case 'UPDATE_CONSTANTS':
      return {
        constantsObject: {
          ...state.constantsObject,
          ...action.constants,
        },
      };
    default:
      return state;
  }
};

export default constants;
