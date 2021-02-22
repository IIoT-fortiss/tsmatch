export const addObservation = observation => (
    {
        type: 'ADD_OBSERVATION',
        observation: observation
    }
);

export const removeAllObservations = observation => (
    {
        type: 'REMOVE_OBSERVATION',
        observation: observation
    }
);
