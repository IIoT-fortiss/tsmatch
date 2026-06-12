/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for service response state.
 */

const initialState = {
  responseList: [],
};

const response = (state = initialState, action) => {
  switch (action.type) {
    case 'ADD_RESPONSE':
      return {
        ...state,
        responseList: [...state.responseList, { ...action.response }],
      };

    case 'REMOVE_RESPONSE': {
      const newList = state.responseList.filter(
        (r) => JSON.stringify(r) !== JSON.stringify(action.response)
      );
      return { ...state, responseList: newList };
    }

    case 'REMOVE_REQUEST_FROM_RESPONSE':
      return {
        responseList: state.responseList
          .map((resp) => {
            if (resp && resp.grouping && resp.grouping[action.requestId]) {
              const newGrouping = { ...resp.grouping };
              delete newGrouping[action.requestId];
              if (Object.keys(newGrouping).length === 0) {
                return null;
              }
              return { ...resp, grouping: newGrouping };
            }
            return resp;
          })
          .filter(Boolean),
      };

    default:
      return { responseList: state.responseList };
  }
};

export default response;
