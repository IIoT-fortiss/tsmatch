/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * defines message structure for storing and removing service requests into redux store
 */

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
