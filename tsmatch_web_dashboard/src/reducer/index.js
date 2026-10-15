/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Root reducer combining all reducers.
 */

import { combineReducers } from 'redux';
import language from './language.js';
import device from './device.js';
import observation from './observation.js';
import request from './request.js';
import response from './response.js';
import constants from './constants.js';
import broker from './broker.js';
import alert from './alert.js';
import fitiot from './fitiot.js';

const reducers = combineReducers({
  language,
  device,
  observation,
  request,
  response,
  constants,
  broker,
  alert,
  fitiot,
});

export default reducers;
