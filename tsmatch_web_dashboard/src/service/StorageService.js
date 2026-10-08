/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Web port of StorageService — uses localStorage instead of AsyncStorage.
 */

import store from '../store/index.js';
import Constants from '../constant/constants.js';

const STORE_KEY = 'tsmatch_store';

class StorageService {
  /**
   * Load persisted state from localStorage and restore to Redux store.
   */
  load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);

      if (data.requestList && Array.isArray(data.requestList)) {
        data.requestList.forEach((req) => {
          store.dispatch({ type: 'ADD_REQUEST', request: req });
        });
      }

      if (data.responseList && Array.isArray(data.responseList)) {
        data.responseList.forEach((resp) => {
          store.dispatch({ type: 'ADD_RESPONSE', response: resp });
        });
      }

      if (data.constantsObject && typeof data.constantsObject === 'object') {
        const { version: _skip, ...restorable } = data.constantsObject;
        store.dispatch({ type: 'UPDATE_CONSTANTS', constants: { ...Constants.constants, ...restorable } });
        Object.assign(Constants.constants, restorable);
      }

      if (data.alertRules || data.alertHistory) {
        store.dispatch({
          type: 'RESTORE_ALERT_STATE',
          rules: data.alertRules || [],
          history: data.alertHistory || [],
        });
      }
    } catch (err) {
      console.error('[StorageService] load error:', err);
    }
  }

  /**
   * Persist current Redux state to localStorage.
   */
  save() {
    try {
      const state = store.getState();
      const data = {
        requestList: (state.request.requestList || []).filter((r) => !r.isExternal),
        responseList: state.response.responseList || [],
        constantsObject: state.constants.constantsObject || {},
        alertRules: state.alert?.rules || [],
        alertHistory: state.alert?.history || [],
      };
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('[StorageService] save error:', err);
    }
  }

  /**
   * Save arbitrary data under a given key.
   * @param {string} key
   * @param {any} data
   */
  saveData(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (err) {
      console.error(`[StorageService] saveData error for ${key}:`, err);
      return false;
    }
  }

  /**
   * Load arbitrary data from localStorage.
   * @param {string} key
   * @returns {any|null}
   */
  loadData(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.error(`[StorageService] loadData error for ${key}:`, err);
      return null;
    }
  }

  /**
   * Remove a key from localStorage.
   * @param {string} key
   */
  clearData(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (err) {
      console.error(`[StorageService] clearData error for ${key}:`, err);
      return false;
    }
  }
}

export default new StorageService();
