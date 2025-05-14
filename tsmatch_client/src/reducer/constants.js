/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.3
 * Description: Redux reducer for managing app-wide constants in state.
 */

const initialState = {
    constantsObject: {}
  };

  /**
   * Redux reducer for updating application constants.
   * Merges new constants into the existing state.
   */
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
