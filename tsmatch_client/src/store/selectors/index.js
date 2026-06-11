/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Redux selectors for requests, responses, devices, and messages.
 */

export const selectMessages = (state) => state.language?.messages || {};
export const selectDeviceList = (state) => state.device?.deviceList || [];
export const selectRequestList = (state) => state.request?.requestList || [];
export const selectResponseList = (state) => state.response?.responseList || [];
export const selectPendingDeleteRequests = (state) => state.request?.pendingDeleteList || [];
export const selectRequestById = (state, id) =>
  (state.request?.requestList || []).find(r => r.uuid === id) || null;
