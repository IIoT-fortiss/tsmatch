/**
 * Copyright (C) 2021-2025 fortiss GmbH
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
            // Check if we already have a request with this UUID
            const existingRequest = state.requestList.find(req => 
                req.uuid === action.request.uuid
            );
            
            if (existingRequest) {
                // Don't add duplicate requests
                return state;
            }
            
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
            
        case 'UPDATE_REQUEST_STATUS':
            return {
                ...state,
                requestList: state.requestList.map(req => 
                    req.uuid === action.payload.uuid 
                        ? { 
                            ...req, 
                            status: action.payload.status,
                            // If it becomes active, mark it as having been active
                            wasEverActive: action.payload.status === 'active' ? true : req.wasEverActive 
                          } 
                        : req
                )
            };
            
        default:
            return state;
    }
}

export default request;

