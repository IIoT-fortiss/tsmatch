/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for service request state.
 */

const initialState = {
  requestList: [],
};

const request = (state = initialState, action) => {
  switch (action.type) {
    case 'ADD_REQUEST': {
      const existingRequest = state.requestList.find(
        (req) => req.uuid === action.request.uuid
      );
      if (existingRequest) {
        return state;
      }
      return { ...state, requestList: [...state.requestList, action.request] };
    }

    case 'REMOVE_REQUEST':
      return {
        ...state,
        requestList: state.requestList.filter(
          (req) => JSON.stringify(req) !== JSON.stringify(action.request)
        ),
      };

    case 'REMOVE_ALL_REQUESTS':
      return { ...state, requestList: [] };

    case 'UPDATE_REQUEST_FEATURE':
      return {
        ...state,
        requestList: state.requestList.map((req) =>
          req.uuid === action.requestId
            ? { ...req, featureOfInterest: action.featureOfInterest }
            : req
        ),
      };

    case 'UPDATE_REQUEST_STATUS':
      return {
        ...state,
        requestList: state.requestList.map((req) =>
          req.uuid === action.payload.uuid
            ? {
                ...req,
                status: action.payload.status,
                wasEverActive:
                  action.payload.status === 'active' ? true : req.wasEverActive,
              }
            : req
        ),
      };

    default:
      return state;
  }
};

export default request;
