/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Custom React hook to manage persistent state using AsyncStorage with loading and error handling.
 */

import { useState, useEffect, useCallback } from 'react';
import StorageService from '../services/StorageService';

/**
 * A reusable hook to persist local state with AsyncStorage (via StorageService abstraction)
 *
 * @param {string} storageKey - Unique key for AsyncStorage
 * @param {*} initialValue - Default fallback value if nothing exists in storage
 * @returns {[any, Function, Function, boolean, Error]} 
 *          [storedValue, saveValue, clearValue, loading, error]
 */
export default function useAsyncStorage(storageKey, initialValue = null) {
  const [state, setState] = useState(initialValue);   // Current stored value
  const [isLoading, setIsLoading] = useState(true);   // Loading state flag
  const [error, setError] = useState(null);           // Holds any storage-related error

  // On mount: Load from storage
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        const data = await StorageService.loadData(storageKey);
        setState(data !== null ? data : initialValue);
      } catch (err) {
        console.error(`Error loading data for ${storageKey}:`, err);
        setError(err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [storageKey, initialValue]);

  /**
   * Saves a new value into storage and updates local state
   * @param {*} newState - Either a direct value or a callback function receiving the current state
   */
  const saveState = useCallback(async (newState) => {
    try {
      setIsLoading(true);
      const value = typeof newState === 'function' ? newState(state) : newState;

      setState(value); // Update React state immediately
      await StorageService.saveData(storageKey, value); // Persist to storage

      setError(null);
      return true;
    } catch (err) {
      console.error(`Error saving data for ${storageKey}:`, err);
      setError(err);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [storageKey, state]);

  /**
   * Clears stored data and resets local state to the initial value
   */
  const clearState = useCallback(async () => {
    try {
      setIsLoading(true);
      await StorageService.clearData(storageKey);
      setState(initialValue);
      setError(null);
      return true;
    } catch (err) {
      console.error(`Error clearing data for ${storageKey}:`, err);
      setError(err);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [storageKey, initialValue]);

  // Return interface: value, save handler, clear handler, loading state, error
  return [state, saveState, clearState, isLoading, error];
}
