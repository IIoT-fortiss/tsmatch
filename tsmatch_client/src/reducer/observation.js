/**
 * Copyright (C) 2021-2025 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @editor Ricardo da Costa Lima - "dacostalima@fortiss.org"
 * @version 4.0
 * Sensor observations related operations on react-redux storage
 */

const initialState = {
    observationList: []
}

/**
 * Observation storage operations on react redux
 * @param state
 * @param action
 * @returns {{observationList: []}}
 */
const observation = (state = initialState, action) => {
    switch (action.type) {
        case 'ADD_OBSERVATION':
            // Handle both raw and aggregated observations
            const newObservation = action.observation;
            
            if (!newObservation || !newObservation.requestId) {
                // Skip invalid observations
                console.warn('⚠️ Skipping invalid observation:', newObservation);
                return state;
            }
            
            if (newObservation.isAggregated && newObservation.source === 'TenSecondAggregator') {
                // For aggregated observations, replace any existing observation with the same UUID or requestId
                const filteredList = state.observationList.filter(obs => 
                    obs.uuid !== newObservation.uuid && 
                    // If UUID is missing, fall back to checking requestId when source is the same
                    !(obs.source === 'TenSecondAggregator' && 
                      obs.requestId === newObservation.requestId && 
                      !obs.uuid && !newObservation.uuid)
                );
                
                return {
                    ...state,
                    observationList: [...filteredList, newObservation]
                };
            } else {
                // For raw observations, just add them (but we're not dispatching these anymore)
                return {
                    ...state,
                    observationList: [...state.observationList, newObservation]
                };
            }
            
        case 'REMOVE_OBSERVATION':
            return {
                ...state,
                observationList: state.observationList.filter(
                    observation => observation.objectId !== (action.objectId || (action.observation && action.observation.objectId))
                ),
            };
        case 'REMOVE_DEVICE_OBSERVATIONS':
            return {
                ...state,
                observationList: state.observationList.filter(
                    observation => !observation.sensorIds.includes(action.deviceId)
                ),
            };
        case 'SET_OBSERVATION_LIST':
            return {
                ...state,
                observationList: action.observationList || []
            };
        case 'RESET_OBSERVATIONS':
            return {
                ...state,
                observationList: []
            };
        
        // Add a new action type to handle request deletion
        case 'REMOVE_REQUEST_OBSERVATIONS':
            return {
                ...state,
                observationList: state.observationList.filter(
                    observation => observation.requestId !== action.requestId
                ),
            };
        case 'ADD_AGGREGATED_OBSERVATION':
            // Get current observations
            const currentObservations = [...state.observationList];
            
            // Check if we already have an aggregated observation for this bucket/request
            const existingIndex = currentObservations.findIndex(o => 
                o.requestId === action.observation.requestId && 
                o.isAggregated === true &&
                // Consider observations within same 10s window as duplicates
                Math.abs(o.timestamp - action.observation.timestamp) < 10000
            );
            
            // Mark the observation as aggregated
            const aggregatedObservation = {
                ...action.observation,
                isAggregated: true
            };
            
            if (existingIndex >= 0) {
                // Replace existing aggregated observation
                currentObservations[existingIndex] = aggregatedObservation;
            } else {
                // Add new aggregated observation
                currentObservations.push(aggregatedObservation);
            }
            
            // Limit total observations stored
            if (currentObservations.length > 500) {
                currentObservations.splice(0, currentObservations.length - 500);
            }
            
            return {
                ...state,
                observationList: currentObservations
            };
    }

    return state;
}

export default observation;

