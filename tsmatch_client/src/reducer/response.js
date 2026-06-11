/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * Service request's response related operations on react-redux storage
 */

const initialState = {
    responseList: []
}

/**
 * Response storage operations on react redux
 * @param state
 * @param action
 * @returns {{responseList: []}}
 */
const response = (state = initialState, action) => {
    switch (action.type) {
        case 'ADD_RESPONSE':
            return {
                ...state,
                responseList: [
                    ...state.responseList,
                    // Make sure to create a new object, don't modify the action.response
                    { ...action.response }
                ]
            }
        case 'REMOVE_RESPONSE':
            state.responseList.forEach(function (response) {
                if (JSON.stringify(response) === JSON.stringify(action.response)) {
                    state.responseList.splice(state.responseList.indexOf(response), 1);
                }
            });
            break;
        case 'REMOVE_SENSOR_FROM_RESPONSE':
            state.responseList.forEach(function (response) {
                if (JSON.stringify(response) === JSON.stringify(action.response)) {
                    state.responseList.splice(state.responseList.indexOf(response), 1);
                    Object.keys(response.grouping).forEach(requestId => {
                        Object.keys(response.grouping[requestId]).forEach(aggregationId => {
                            response.grouping[requestId][aggregationId].forEach(sensorId => {
                                if (sensorId === action.sensorId) {
                                    response.grouping[requestId][aggregationId].splice(
                                        response.grouping[requestId][aggregationId].indexOf(sensorId), 1
                                    );
                                }
                            });
                        });
                    });

                    state.responseList.push(response);
                }
            });

            break;

        case 'REMOVE_REQUEST_FROM_RESPONSE':
            return {
                responseList: state.responseList.map(response => {
                    if (response && response.grouping && response.grouping[action.requestId]) {
                        // Create a new response object with the updated grouping
                        const newGrouping = { ...response.grouping };
                        delete newGrouping[action.requestId];
                        
                        // Only keep this response if there are other groupings left
                        if (Object.keys(newGrouping).length === 0) {
                            return null; // This will be filtered out below
                        }
                        
                        return {
                            ...response,
                            grouping: newGrouping
                        };
                    }
                    return response;
                }).filter(Boolean) // Remove null values
            };
    }

    return {responseList: state.responseList};
}

export default response;
