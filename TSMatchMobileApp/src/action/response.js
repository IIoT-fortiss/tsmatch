export const addResponse = response => (
    {
        type: 'ADD_RESPONSE',
        response: response
    }
);

export const removeResponse = response => (
    {
        type: 'REMOVE_RESPONSE',
        response: response
    }
);
