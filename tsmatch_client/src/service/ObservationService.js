/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 2.0
 * Description: Observation utility service for formatting, Redux state updates,
 *              and persistent storage of observation data.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import store from '../config/store';

const OBSERVATION_STORAGE_KEY = 'observations';

/**
 * This class includes common functions related with observations
 */
class ObservationService {
  constructor() {
    // Initialize if needed
  }

  /**
   * Extract location info from given observation and format it
   * @param observation
   */
  static getLocationTextFromObservation(observation) {
    let locationString = "Building Name: " + observation.location.building.name + " ";
    locationString += "Building address: " + observation.location.building.address + " ";
    if (observation.location.floor) {
      locationString += "Floor: " + observation.location.floor + " ";
    }
    if (observation.location.room) {
      locationString += "Room: " + observation.location.room;
    }

    return locationString;
  }

  getObservationList() {
    try {
      return store.getState().observation.observationList || [];
    } catch (error) {
      console.error('Error getting observation list:', error);
      return [];
    }
  }

  setObservationList(observationList) {
    try {
      // Update Redux state
      store.dispatch({ type: 'SET_OBSERVATION_LIST', observationList });
      
      // Also persist to AsyncStorage for backup
      AsyncStorage.setItem(OBSERVATION_STORAGE_KEY, JSON.stringify(observationList))
        .catch(err => console.error('Error saving observations to AsyncStorage:', err));
      
      return true;
    } catch (error) {
      console.error('Error setting observation list:', error);
      return false;
    }
  }

  addObservation(observation) {
    try {
      const observationList = this.getObservationList();
      const updatedList = [...observationList, observation];
      
      this.setObservationList(updatedList);
      
      return observation;
    } catch (error) {
      console.error('Error adding observation:', error);
      return null;
    }
  }

  deleteObservationsForRequest(requestId) {
    try {
      const observations = this.getObservationList();
      const updatedObservations = observations.filter(obs => obs.requestId !== requestId);
      
      // Update if any were removed
      if (updatedObservations.length !== observations.length) {
        this.setObservationList(updatedObservations);
        console.log(`Deleted ${observations.length - updatedObservations.length} observations for request ${requestId}`);
      }
      
      return true;
    } catch (error) {
      console.error(`Error deleting observations for request ${requestId}:`, error);
      return false;
    }
  }
}

export default ObservationService;
