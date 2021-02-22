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
            state.requestList.push(action.request);
            break;
        case 'REMOVE_REQUEST':
            state.requestList.forEach(function (request) {
                if (request["uuid"][0] === action.requestId) {
                    state.requestList.splice(state.requestList.indexOf(request), 1);
                }
            });
            break;
    }

    return {requestList: state.requestList};
}

export default request;

