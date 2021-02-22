export const addDevice = device => (
    {
        type: 'ADD_DEVICE',
        device: device
    }
);

export const removeDevice = device => (
    {
        type: 'REMOVE_DEVICE',
        device: device
    }
);
