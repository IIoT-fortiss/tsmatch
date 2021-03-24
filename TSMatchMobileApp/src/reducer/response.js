/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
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
            if (!state.responseList.includes(action.response)) {
                state.responseList.push(action.response);
            }
            break;
        case 'REMOVE_RESPONSE':
            state.responseList.forEach(function (response) {
                if (response.objectId === action.response.objectId) {
                    state.responseList.splice(state.responseList.indexOf(response), 1);
                }
            });
            break;
    }

    return {responseList: state.responseList};
}

export default response;

