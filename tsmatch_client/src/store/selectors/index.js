/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Redux selectors for requests, responses, devices, and messages.
 */

import { createSelector } from 'reselect';

const EMPTY_OBJ = {};
const EMPTY_ARR = [];

const _messages        = state => state.language?.messages;
const _deviceList      = state => state.device?.deviceList;
const _requestList     = state => state.request?.requestList;
const _responseList    = state => state.response?.responseList;
const _pendingDeleteList = state => state.request?.pendingDeleteList;

export const selectMessages             = createSelector(_messages,         m => m ?? EMPTY_OBJ);
export const selectDeviceList           = createSelector(_deviceList,       d => d ?? EMPTY_ARR);
export const selectRequestList          = createSelector(_requestList,      r => r ?? EMPTY_ARR);
export const selectResponseList         = createSelector(_responseList,     r => r ?? EMPTY_ARR);
export const selectPendingDeleteRequests = createSelector(_pendingDeleteList, p => p ?? EMPTY_ARR);

export const selectRequestById = createSelector(
  _requestList,
  (_, id) => id,
  (list, id) => (list ?? EMPTY_ARR).find(r => r.uuid === id) ?? null,
);
