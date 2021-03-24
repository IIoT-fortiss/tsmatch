/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
 * defines message structure for storing and removing service requests' responses into redux store
 */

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
