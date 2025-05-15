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

const TimeRangeSelector = ({ timeRange, onChange }) => {
  return (
    <View style={styles.timeRangeSelector}>
      <Text style={styles.timeRangeLabel}>Data Range:</Text>
      <View style={styles.timeRangeButtons}>
        {[
          { key: 'day', label: 'Day' },
          { key: 'week', label: 'Week' },
          { key: 'month', label: 'Month' },
          { key: 'all', label: 'All' }
        ].map((range) => (
          <TouchableOpacity
            key={range.key}
            style={[
              styles.timeRangeButton,
              timeRange === range.key && styles.timeRangeButtonActive
            ]}
            onPress={() => onChange(range.key)}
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

const styles = EStyleSheet.create({
  timeRangeSelector: {
    marginVertical: 8,
    paddingHorizontal: 4,
  },
  timeRangeLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
    marginBottom: 4,
  },
  timeRangeButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  timeRangeButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
    marginHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  timeRangeButtonActive: {
    backgroundColor: COLORS.blue,
    borderColor: COLORS.blue,
  },
  timeRangeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
    opacity: 1,
  },
  timeRangeButtonTextActive: {
    color: '#ffffff',
    fontWeight: '700',
    opacity: 1,
  },
});

export default TimeRangeSelector;
