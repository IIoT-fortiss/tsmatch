/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * defines message structure for storing and removing device data into redux store
 */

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
