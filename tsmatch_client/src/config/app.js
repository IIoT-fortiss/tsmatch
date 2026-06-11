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
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import BootSplash from 'react-native-bootsplash';
import store from './store';
import { Provider } from 'react-redux';
import AppNavigation from '../config/navigation';
import LocalStorageService from "../service/LocalStorageService";
import notifee, { EventType } from '@notifee/react-native';
import ForegroundServiceUtil from '../utils/ForegroundServiceUtil';

/**
 * Notification Event Handler
 * Manages foreground notification interactions including dismissals and presses
 * Provides logging for debugging and analytics purposes
 */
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

/**
 * Root Application Component
 * Handles application lifecycle, state management, and service orchestration
 * Provides Redux store context and navigation configuration
 */
export default class App extends React.Component {
    /**
     * Lifecycle method for component initialisation
     * Sets up local storage synchronisation and foreground service
     * Handles error cases and service availability
     */
    componentDidMount() {
        BootSplash.hide({ fade: true });

        // Initialise local storage synchronisation
        LocalStorageService.loadDataFromLocalStorage();
        store.subscribe(() => {
            LocalStorageService.storeStateIntoLocalStorage();
        });

        // Configure foreground service with error handling
        try {
            if (ForegroundServiceUtil) {
                // Initialise foreground service if available
                console.log('ForegroundServiceUtil is available');
                // Additional service configuration can be added here
            }
        } catch (error) {
            console.error('Error with ForegroundServiceUtil:', error);
        }
    }

    /**
     * Lifecycle method for cleanup
     * Ensures proper service termination and resource release
     * Implements safe shutdown with error handling
     */
    componentWillUnmount() {
        try {
            if (ForegroundServiceUtil && typeof ForegroundServiceUtil.stopService === 'function') {
                ForegroundServiceUtil.stopService();
            }
        } catch (error) {
            console.error('Error stopping foreground service:', error);
        }
    }

    /**
     * Render method
     * Provides Redux store context to the application
     * Configures main navigation structure
     * @returns {JSX.Element} Application root component
     */
    render() {
        return (
            <GestureHandlerRootView style={{ flex: 1 }}>
                <Provider store={store}>
                    <AppNavigation />
                </Provider>
            </GestureHandlerRootView>
        );
    }
}