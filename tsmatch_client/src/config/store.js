/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Initializes and exports the Redux store using Redux Toolkit.
 */

import { createStore, applyMiddleware } from 'redux';
import reducers from '../reducer';

// Create the store
const store = createStore(reducers);

// Export as default
export default store;
