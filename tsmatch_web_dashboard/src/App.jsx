/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Root application component for TSMatch Web Dashboard.
 */

import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import store from './store/index.js';
import StorageService from './service/StorageService.js';
import MQTTClientService from './service/MQTTClientService.js';
import Constants from './constant/constants.js';
import Layout from './components/Layout.jsx';
import HomePage from './pages/HomePage.jsx';
import DiscoverPage from './pages/DiscoverPage.jsx';
import ServicesPage from './pages/ServicesPage.jsx';
import MonitorPage from './pages/MonitorPage.jsx';
import AskPage from './pages/AskPage.jsx';
import AlertsPage from './pages/AlertsPage.jsx';
import AboutPage from './pages/AboutPage.jsx';

function AppInner() {
  useEffect(() => {
    // Restore persisted state
    StorageService.load();
    MQTTClientService.loadDeletedIds();

    // Subscribe to save state on every store change
    const unsubscribe = store.subscribe(() => {
      StorageService.save();
    });

    // Auto-connect if we have saved broker settings
    const state = store.getState();
    const savedUrl = state.constants?.constantsObject?.BROKER_URL || Constants.constants.BROKER_URL;
    if (savedUrl) {
      // Give Constants.constants a chance to be updated from Redux first
      setTimeout(() => {
        const url = Constants.constants.BROKER_URL;
        if (url) {
          console.log('[App] Auto-connecting to saved broker:', url);
          MQTTClientService.connect();
        }
      }, 100);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/*"
          element={
            <Layout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/services" element={<ServicesPage />} />
                <Route path="/monitor" element={<MonitorPage />} />
                <Route path="/ask" element={<AskPage />} />
                <Route path="/alerts" element={<AlertsPage />} />
                <Route path="/about" element={<AboutPage />} />
              </Routes>
            </Layout>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <AppInner />
    </Provider>
  );
}
