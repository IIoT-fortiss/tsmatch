export const addRequest = request => (
    {
        type: 'ADD_REQUEST',
        request: request
    }
);

export const removeRequest = request => (
    {
        type: 'REMOVE_REQUEST',
        request: request
    }
);
