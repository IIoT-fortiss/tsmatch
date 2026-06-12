/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * UI language reducer — English hardcoded for the web dashboard.
 */

const messages = {
  appTitleShort: 'TSMatch',
  fullAppTitle: 'Thing-Service-Match Dashboard',
  iiotLab: 'fortiss IIoT Lab',
  useFromSettings: 'Custom Environment',
  discover: 'Discover',
  describe: 'Services',
  monitor: 'Monitor',
  home: 'Home',
  connected: 'Connected',
  disconnected: 'Disconnected',
  deviceCount: 'Devices',
  deviceDetails: 'Device Details',
  thing: 'Thing',
  location: 'Location',
  unit: 'Unit',
  source: 'Source',
  close: 'Close',
  save: 'Save',
  cancel: 'Cancel',
  settingsSavedSuccessfully: 'Settings saved successfully.',
  discoverPageHeader: 'Available sensors in the environment',
  describePageDefinition: 'Configure and monitor your service requests',
  perRoom: 'per room',
  fileNotSelected: 'No file selected',
};

const initialState = {
  code: 'en',
  messages,
};

const language = (state = initialState, action) => {
  switch (action.type) {
    default:
      return state;
  }
};

export default language;
