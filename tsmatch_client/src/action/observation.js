/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * defines message structure for storing and removing observations into redux store
 */

export const addObservation = observation => (
    {
        type: 'ADD_OBSERVATION',
        observation: observation
    }
);

export const removeObservations = observation => (
    {
        type: 'REMOVE_OBSERVATION',
        observation: observation
    }
);

export const removeAllObservations = deviceId => (
    {
        type: 'REMOVE_DEVICE_OBSERVATIONS',
        deviceId: deviceId
    }
);
