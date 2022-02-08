/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.2
 * defines message structure for storing constants into redux store
 */

export const addConstants = constants => (
    {
        type: 'UPDATE_CONSTANTS',
        constants: constants
    }
);
