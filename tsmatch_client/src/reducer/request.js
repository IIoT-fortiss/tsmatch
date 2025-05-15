/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @editor Ricardo da Costa Lima - "dacostalima@fortiss.org"
 * @version 4.0
 * Service request related operations on react-redux storage
 */

const initialState = {
    requestList: []
}

/**
 * Request storage operations on react redux
 * @param state
 * @param action
 * @returns {{requestList: []}}
 */
const request = (state = initialState, action) => {
    switch (action.type) {
        case 'ADD_REQUEST':
            // Create a new array with the new request added
            return {
                ...state,
                requestList: [...state.requestList, action.request]
            };
            
        case 'REMOVE_REQUEST':
            // Create a new array without the removed request
            return {
                ...state,
                requestList: state.requestList.filter(request => 
                    JSON.stringify(request) !== JSON.stringify(action.request)
                )
            };
            
        case 'REMOVE_ALL_REQUESTS':
            // Return a new state with an empty array
            return {
                ...state,
                requestList: []
            };
            
        default:
            return state;
    }
}

export default request;

