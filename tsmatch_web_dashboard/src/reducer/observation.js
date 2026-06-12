/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for managing sensor observations.
 */

const initialState = {
  observationList: [],
};

const observation = (state = initialState, action) => {
  switch (action.type) {
    case 'ADD_OBSERVATION': {
      const newObservation = action.observation;
      if (!newObservation || !newObservation.requestId) {
        console.warn('Skipping invalid observation:', newObservation);
        return state;
      }
      if (newObservation.isAggregated && newObservation.source === 'TenSecondAggregator') {
        const filteredList = state.observationList.filter(
          (obs) =>
            obs.uuid !== newObservation.uuid &&
            !(
              obs.source === 'TenSecondAggregator' &&
              obs.requestId === newObservation.requestId &&
              !obs.uuid &&
              !newObservation.uuid
            )
        );
        return { ...state, observationList: [...filteredList, newObservation] };
      } else {
        return { ...state, observationList: [...state.observationList, newObservation] };
      }
    }

    case 'REMOVE_OBSERVATION':
      return {
        ...state,
        observationList: state.observationList.filter(
          (obs) =>
            obs.objectId !==
            (action.objectId || (action.observation && action.observation.objectId))
        ),
      };

    case 'SET_OBSERVATION_LIST':
      return { ...state, observationList: action.observationList || [] };

    case 'RESET_OBSERVATIONS':
      return { ...state, observationList: [] };

    case 'REMOVE_REQUEST_OBSERVATIONS':
      return {
        ...state,
        observationList: state.observationList.filter(
          (obs) => obs.requestId !== action.requestId
        ),
      };

    case 'ADD_AGGREGATED_OBSERVATION': {
      const currentObservations = [...state.observationList];
      const existingIndex = currentObservations.findIndex(
        (o) =>
          o.requestId === action.observation.requestId &&
          o.isAggregated === true &&
          Math.abs(o.timestamp - action.observation.timestamp) < 10000
      );
      const aggregatedObservation = { ...action.observation, isAggregated: true };
      if (existingIndex >= 0) {
        currentObservations[existingIndex] = aggregatedObservation;
      } else {
        currentObservations.push(aggregatedObservation);
      }
      if (currentObservations.length > 500) {
        currentObservations.splice(0, currentObservations.length - 500);
      }
      return { ...state, observationList: currentObservations };
    }

    default:
      return state;
  }
};

export default observation;
