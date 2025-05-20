/**
 * Copyright (C) 2021 fortiss GmbH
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
            return {
                ...state,
                observationList: [...state.observationList, action.observation],
            };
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
    }

    return state;
}

export default observation;

