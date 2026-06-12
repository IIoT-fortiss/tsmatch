/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Web port of AspectService — only store import path differs.
 */

import store from '../store/index.js';

export default class AspectService {
  /**
   * Find a response object from the given list by its requestId.
   */
  static findResponseByRequestId(requestId, responseList) {
    let searchedResponse = null;
    responseList.forEach((response) => {
      if (response && response.grouping) {
        Object.keys(response.grouping).forEach((key) => {
          if (key === requestId) {
            searchedResponse = response;
          }
        });
      }
    });
    return searchedResponse;
  }

  /**
   * Find a request from the given request list by its id.
   */
  static findRequestById(requestId, requestList) {
    let searchedRequest = null;
    requestList.forEach((request) => {
      if (request.uuid === requestId) {
        searchedRequest = request;
      }
    });
    return searchedRequest;
  }

  /**
   * Extract response from the given payload and store it in Redux.
   */
  static storeResponse(payload, requestList) {
    if (Object.keys(payload).length === 0) {
      console.log('[ENGINE] empty response');
      return;
    }

    console.log('[ENGINE] response:', JSON.stringify(payload).slice(0, 300));

    if (!payload.result) {
      console.warn('[ENGINE] matching failed:', payload.message);
      return;
    }

    if (payload.grouping) {
      for (const request of requestList) {
        if (Object.keys(payload.grouping).includes(request.uuid)) {
          console.log(
            '[ENGINE] matched request',
            request.uuid.slice(0, 8),
            '→',
            JSON.stringify(payload.grouping[request.uuid]).slice(0, 200)
          );
          store.dispatch({ type: 'ADD_RESPONSE', response: payload });
        }
      }
    } else if (payload.requestId) {
      for (const request of requestList) {
        if (payload.requestId === request.uuid) {
          store.dispatch({ type: 'ADD_RESPONSE', response: payload });
        }
      }
    }
  }
}
