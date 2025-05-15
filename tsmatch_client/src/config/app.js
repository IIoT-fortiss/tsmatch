/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Main React Native component that loads data, sets up the store, and handles navigation.
 */

import React from 'react';
import store from './store';
import { Provider } from 'react-redux';
import AppNavigation from '../config/navigation';
import LocalStorageService from "../service/LocalStorageService";
import notifee, { EventType } from '@notifee/react-native';
import ForegroundServiceUtil from '../utils/ForegroundServiceUtil';

// Add this foreground event handler
notifee.onForegroundEvent(({ type, detail }) => {
  switch (type) {
    case EventType.DISMISSED:
      console.log('User dismissed notification', detail.notification);
      break;
    case EventType.PRESS:
      console.log('User pressed notification', detail.notification);
      break;
  }
});

export default class App extends React.Component {
  componentDidMount() {
    // Load state and enable syncing with local storage
    LocalStorageService.loadDataFromLocalStorage();
    store.subscribe(() => {
      LocalStorageService.storeStateIntoLocalStorage();
    });

    // Handle ForegroundServiceUtil safely with proper error handling
    try {
      // Only use ForegroundServiceUtil if it exists
      if (ForegroundServiceUtil) {
        // Add your ForegroundServiceUtil logic here if needed
        console.log('ForegroundServiceUtil is available');
      }
    } catch (error) {
      console.error('Error with ForegroundServiceUtil:', error);
    }
  }

  componentWillUnmount() {
    try {
      if (ForegroundServiceUtil && typeof ForegroundServiceUtil.stopService === 'function') {
        ForegroundServiceUtil.stopService();
      }
    } catch (error) {
      console.error('Error stopping foreground service:', error);
    }
  }

  render() {
    return (
      <Provider store={store}>
        <AppNavigation />
      </Provider>
    );
  }
}