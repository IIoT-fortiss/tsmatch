/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: TimeRangeSelector provides quick access to change time filters for sensor data display.
 */

import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import EStyleSheet from "react-native-extended-stylesheet";
import COLORS from '../../theme/colors';

/**
 * TimeRangeSelector Component
 * Renders a group of buttons for selecting time range filters
 * 
 * @param {string} timeRange - Currently selected time range
 * @param {Function} onChangeTimeRange - Handler for time range selection
 * @param {string} observationKey - Unique identifier for the observation
 * @returns {JSX.Element} Time range selection interface
 */
const TimeRangeSelector = ({ timeRange, onChangeTimeRange, observationKey }) => {
  /**
   * Available time range options
   * Ordered from shortest to longest duration
   */
  const timeRangeOptions = [
    { key: 'day', label: 'Day' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
    { key: 'all', label: 'All' }
  ];

  return (
    <View style={styles.timeRangeSelector}>
      <Text style={styles.timeRangeLabel}>Data Range:</Text>
      <View style={styles.timeRangeButtons}>
        {/* Map through time range options to create selection buttons */}
        {timeRangeOptions.map((range) => (
          <TouchableOpacity
            key={range.key}
            style={[
              styles.timeRangeButton,
              timeRange === range.key && styles.timeRangeButtonActive
            ]}
            onPress={() => onChangeTimeRange(observationKey, range.key)}
          >
            <Text style={[
              styles.timeRangeButtonText,
              timeRange === range.key && styles.timeRangeButtonTextActive
            ]}>
              {range.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

/**
 * Component styles
 * Organised by layout hierarchy:
 * - Container and layout
 * - Label styling
 * - Button group appearance
 * - Individual button states
 * - Text variations
 */
const styles = EStyleSheet.create({
  // Container for the entire selector
  timeRangeSelector: {
    marginVertical: 8,
    width: '100%',
    paddingHorizontal: 0,
  },
  // Label text styling
  timeRangeLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
    marginBottom: 6,
  },
  // Button group container
  timeRangeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    width: '100%',
  },
  // Individual button base styling
  timeRangeButton: {
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderRadius: 6,
    flex: 1,
    marginHorizontal: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    minHeight: 28,
    minWidth: 60,
  },
  // Active button state styling
  timeRangeButtonActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },
  // Button text base styling
  timeRangeButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },
  // Active button text state
  timeRangeButtonTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
});

export default TimeRangeSelector;
