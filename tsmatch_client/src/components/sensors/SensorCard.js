/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: SensorCard component that displays sensor data, graph, and interactions such as spikes and location details.
 */

import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import EStyleSheet from 'react-native-extended-stylesheet';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import TimeRangeSelector from '../ui/TimeRangeSelector';
import COLORS from '../../theme/colors';
import GraphSvg from '../graphs/GraphSvg';
import { formatDecimal } from '../../utils/FormatUtils';

// Helper function to format timestamps
const formatTime = (timestamp) => {
  if (!timestamp) return 'N/A';
  const date = new Date(timestamp);
  return date.toLocaleString();
};

/**
 * SensorCard Component
 * Displays detailed sensor information including current readings, statistics,
 * and an optional interactive graph view
 * 
 * @param {Object} observation - Sensor observation data
 * @param {string} timeRange - Selected time range for graph display
 * @param {boolean} isGraphVisible - Controls graph visibility
 * @param {Function} onChangeTimeRange - Handler for time range changes
 * @param {Function} onToggleGraph - Handler for toggling graph visibility
 * @param {Function} onShowLocationDetails - Handler for showing sensor location
 * @param {Function} onViewSpikes - Handler for viewing data spikes
 * @param {Function} onShowAveragingInfo - Handler for showing averaging information
 * @param {Object} graphData - Time series data for graph plotting
 */
const SensorCard = ({
  observation,
  timeRange,
  isGraphVisible,
  onChangeTimeRange,
  onToggleGraph,
  onShowLocationDetails,
  onViewSpikes,
  onShowAveragingInfo,
  graphData
}) => {
  const unit = observation.unit || '';

  /**
   * Validates graph data to ensure it meets minimum requirements
   * Checks for array validity, sufficient data points, and value integrity
   * @returns {boolean} True if data is valid for graphing
   */
  const validGraphData = React.useMemo(() => {
    if (!graphData || !Array.isArray(graphData.values) || !Array.isArray(graphData.timestamps)) {
      return false;
    }

    // At least 2 valid data points required for meaningful visualisation
    if (graphData.values.length < 2 || graphData.timestamps.length < 2) {
      return false;
    }

    // Ensure data integrity - count valid numerical points
    let validPoints = 0;
    for (let i = 0; i < graphData.values.length; i++) {
      const value = graphData.values[i];
      const timestamp = graphData.timestamps[i];
      if (value !== null && value !== undefined && !isNaN(value) &&
          timestamp !== null && timestamp !== undefined && !isNaN(timestamp)) {
        validPoints++;
      }
    }

    return validPoints >= 2;
  }, [graphData]);

  return (
    <View style={styles.card}>
      {/* Card header with title and status */}
      <View style={styles.cardTitleContainer}>
        <TouchableOpacity
          style={styles.cardTitleWithStatus}
          onPress={() => onShowLocationDetails(observation.fullLocation)}
        >
          <View style={[
            styles.statusIndicator,
            observation.isConnected ? styles.statusConnected : styles.statusDisconnected
          ]} />
          <View style={styles.clickableContainer}>
            <Text style={styles.cardTitle} numberOfLines={1} ellipsizeMode="tail">
              {observation.title}
            </Text>
            <Icon name="chevron-right" size={14} color={COLORS.blue + "80"} style={{ marginLeft: 4 }} />
          </View>
        </TouchableOpacity>

        {observation.isAggregated && (
          <TouchableOpacity
            style={styles.aggregatedBadge}
            onPress={() => onShowAveragingInfo(observation.locationType)}
          >
            <Icon name="calculator-variant" size={12} color={COLORS.blue} />
            <Text style={styles.aggregatedBadgeText}>
              Averaged room
            </Text>
            <Icon name="information-outline" size={11} color={COLORS.blue} style={{ marginLeft: 3 }} />
          </TouchableOpacity>
        )}
      </View>

      {/* Stats display */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Icon
            name={observation.sensorType?.toLowerCase().includes("temp") ? "thermometer" :
                  observation.sensorType?.toLowerCase().includes("humid") ? "water-percent" :
                  observation.sensorType?.toLowerCase().includes("press") ? "gauge" :
                  observation.sensorType?.toLowerCase().includes("light") ? "white-balance-sunny" :
                  "chart-line-variant"}
            size={24}
            color={COLORS.blue}
          />
          <Text style={styles.statLabel}>Current</Text>
          <Text style={styles.statValue}>
            {formatDecimal(observation.currently)} {unit}
          </Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statItem}>
          <Icon name="arrow-up-bold" size={24} color={COLORS.blue} />
          <Text style={styles.statLabel}>Maximum</Text>
          <Text style={styles.statValue}>
            {formatDecimal(observation.max)} {unit}
          </Text>
        </View>

        <View style={styles.statDivider} />

        <View style={styles.statItem}>
          <Icon name="arrow-down-bold" size={24} color={COLORS.blue} />
          <Text style={styles.statLabel}>Minimum</Text>
          <Text style={styles.statValue}>
            {formatDecimal(observation.min)} {unit}
          </Text>
        </View>
      </View>

      {/* Enhanced range display for aggregated sensors */}
      {observation.isAggregated && observation.sensorCount > 0 && (
        <View style={styles.enhancedRangeContainer}>
          <View style={styles.rangeInfoHeader}>
            <Icon 
              name="devices" 
              size={16} 
              color={COLORS.blue}
              style={styles.rangeInfoIcon} 
            />
            <Text style={styles.enhancedRangeTitle}>
              Current Readings {observation.sensorCount > 1 ? `Across ${observation.sensorCount} Sensors` : `From 1 Sensor`}
            </Text>
          </View>
          
          {/* Only show comparison section when there are multiple sensors */}
          {observation.sensorCount > 1 && (
            <View style={styles.enhancedRangeValues}>
              <View style={styles.enhancedRangeItem}>
                <View style={styles.enhancedRangeBadge}>
                  <Icon name="thermometer-high" size={18} color="#ef4444" />
                </View>
                <View>
                  <Text style={styles.enhancedRangeLabel}>Highest Sensor</Text>
                  <Text style={styles.enhancedRangeValue}>
                    {observation.currentMax !== null && observation.currentMax !== undefined
                      ? `${observation.currentMax}${unit}`
                      : "N/A"}
                  </Text>
                </View>
              </View>

              <View style={styles.enhancedRangeDivider} />

              <View style={styles.enhancedRangeItem}>
                <View style={[styles.enhancedRangeBadge, styles.enhancedRangeBadgeLow]}>
                  <Icon name="thermometer-low" size={18} color="#10b981" />
                </View>
                <View>
                  <Text style={styles.enhancedRangeLabel}>Lowest Sensor</Text>
                  <Text style={styles.enhancedRangeValue}>
                    {observation.currentMin !== null && observation.currentMin !== undefined
                      ? `${observation.currentMin}${unit}`
                      : "N/A"}
                  </Text>
                </View>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.cardButtonsRow}>
        <TouchableOpacity style={styles.cardActionButton} onPress={onViewSpikes}>
          <Icon name="chart-bell-curve" size={16} color={COLORS.blue} />
          <Text style={styles.cardActionButtonText}>View Spikes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, isGraphVisible && styles.toggleButtonActive]}
          onPress={onToggleGraph}
        >
          <Text style={styles.toggleButtonText}>
            {isGraphVisible ? 'Hide Graph' : 'Show Graph'}
          </Text>
          <Icon
            name={isGraphVisible ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={COLORS.blue}
          />
        </TouchableOpacity>
      </View>

      {/* Graph section */}
      {isGraphVisible && (
        <View style={styles.graphContainer}>
          <TimeRangeSelector
            timeRange={timeRange}
            onChangeTimeRange={onChangeTimeRange}
            observationKey={observation.key}
          />

          {!validGraphData ? (
            <View style={styles.pendingGraphContainer}>
              <ActivityIndicator size="small" color={COLORS.blue} />
              <Text style={styles.pendingGraphText}>
                {graphData?.values?.length === 1 ?
                  "Need more data points..." :
                  "Waiting for sensor data..."}
              </Text>
              <Text style={styles.pendingGraphSubText}>
                {graphData?.values?.length > 0 ?
                  `${graphData.values.length} data point(s) available but at least 2 are needed for the graph` :
                  "No data points available yet"
                }
              </Text>
            </View>
          ) : (
            <React.Fragment>
              <GraphSvg
                values={graphData.values}
                timestamps={graphData.timestamps}
                unit={unit}
              />

              <View style={styles.updatedContainer}>
                <Text style={styles.dataPointsText}>
                  Showing {graphData.values.length} data points
                </Text>
                <Text style={styles.updatedText}>
                  Last updated: {formatTime(graphData.timestamps[graphData.timestamps.length - 1])}
                </Text>
              </View>
            </React.Fragment>
          )}
        </View>
      )}
    </View>
  );
};

const styles = EStyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2
  },
  cardTitleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  cardTitleWithStatus: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8
  },
  statusConnected: {
    backgroundColor: "#10b981"
  },
  statusDisconnected: {
    backgroundColor: "#ef4444"
  },
  clickableContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingVertical: 0,
    paddingHorizontal: 12,
    borderRadius: 6,
    flex: 1,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    height: 36,
    maxWidth: "90%"
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.blue,
    flex: 1,
  },
  aggregatedBadge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    paddingVertical: 0,
    paddingHorizontal: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    height: 36
  },
  aggregatedBadgeText: {
    fontSize: 10,
    fontWeight: '500',
    color: COLORS.blue,
    marginLeft: 3,
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1
  },
  statItem: {
    flex: 1,
    alignItems: "center"
  },
  statDivider: {
    width: 1,
    height: "70%",
    backgroundColor: "#e2e8f0"
  },
  statLabel: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 6,
    fontWeight: "500"
  },
  statValue: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1e293b",
    marginTop: 2
  },
  enhancedRangeContainer: {
    marginBottom: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 8, // Less padding for single sensor
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  rangeInfoHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0, // No bottom margin for single sensor
  },
  rangeInfoIcon: {
    marginRight: 10, // Increase space between icon and text
  },
  enhancedRangeTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.blue,
    marginBottom: 0, // No bottom margin for single sensor
  },
  enhancedRangeValues: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  enhancedRangeItem: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  enhancedRangeBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#fef2f2",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  enhancedRangeBadgeLow: {
    backgroundColor: "#d1fae5",
  },
  enhancedRangeLabel: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 4,
  },
  enhancedRangeValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
  },
  enhancedRangeDivider: {
    width: 1,
    height: "70%",
    backgroundColor: "#e2e8f0",
    marginHorizontal: 8,
  },
  rangeSpread: {
    marginTop: 8,
    alignItems: "center",
  },
  rangeSpreadText: {
    fontSize: 12,
    color: "#64748b",
  },
  rangeSpreadValue: {
    fontWeight: "600",
    color: "#1e293b",
  },
  cardButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 8,
  },
  cardActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: COLORS.light_blue,
    borderRadius: 12,
    flex: 0.48,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
  },
  cardActionButtonText: {
    fontSize: 14,
    color: COLORS.blue,
    fontWeight: '500',
    marginLeft: 5,
  },
  toggleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    backgroundColor: "#ffffff",
    borderRadius: 12,
    flex: 0.48,
    borderWidth: 1,
    borderColor: "#e2e8f0"
  },
  toggleButtonActive: {
    borderColor: "#e2e8f0"
  },
  toggleButtonText: {
    fontSize: 14, 
    color: "#000", 
    fontWeight: "600",
    marginRight: 4
  },
  graphContainer: {
    marginTop: 8,
    borderRadius: 16,
    overflow: "visible",
    paddingTop: 5,
    paddingBottom: 8,
    alignItems: "center",
    width: "100%"
  },
  pendingGraphContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginVertical: 10,
    width: "100%",
    minHeight: 140,
  },
  pendingGraphText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.blue,
    marginTop: 12,
    textAlign: "center",
  },
  pendingGraphSubText: {
    fontSize: 13,
    color: "#64748b",
    marginTop: 8,
    textAlign: "center",
    maxWidth: "80%",
  },
  noDataText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginVertical: 20,
    fontStyle: 'italic',
  },
  updatedContainer: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    width: "100%",
    paddingHorizontal: 0
  },
  updatedText: {
    fontSize: 10,
    color: "#94A3B8",
    textAlign: "right",
    fontStyle: "italic"
  },
  dataPointsText: {
    fontSize: 10,
    color: "#94A3B8",
    textAlign: "left",
    fontStyle: "italic"
  },
  toggleGraphTypeButton: {
    padding: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    marginBottom: 8,
  },
  toggleGraphTypeText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  singleSensorMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
    backgroundColor: '#f0f9ff',
    borderRadius: 8,
    marginTop: 8,
  },
  singleSensorIcon: {
    marginRight: 8,
  },
  singleSensorText: {
    fontSize: 14,
    color: '#0369a1',
    fontWeight: '500',
  },
});

export default SensorCard;
