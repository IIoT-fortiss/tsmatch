/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux store configuration for the web dashboard.
 */

import { createStore } from 'redux';
import reducers from '../reducer/index.js';

const store = createStore(reducers);

export default store;
