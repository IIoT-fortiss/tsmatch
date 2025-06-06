/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Modal displaying sensor data spikes including direction, change value, and timestamps.
 */

import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet
} from 'react-native';
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import COLORS from "../../theme/colors";
import { formatDecimal } from '../../utils/FormatUtils';

 /**
 * SpikesModal Component
 * Displays a modal showing significant changes (spikes) in sensor readings
 * Supports both single sensor and global (all sensors) views
 * 
 * @param {boolean} visible - Controls modal visibility
 * @param {Function} onClose - Handler for modal closure
 * @param {Array} spikes - Array of spike data objects
 * @param {boolean} loading - Loading state indicator
 * @param {string} sensorType - Type of sensor being monitored
 * @param {string} observationTitle - Title of the observation
 * @param {boolean} isGlobalView - Flag for global view mode
 * @param {Function} onClearSpikes - Handler for clearing spikes data
 */
const SpikesModal = ({
    visible,
    onClose,
    spikes = [],
    loading = false,
    sensorType = '',
    observationTitle = '',
    isGlobalView = false,
    onClearSpikes
}) => {
    // Determine modal title based on view mode
    const title = isGlobalView 
        ? 'All Sensor Spikes' 
        : `${sensorType} Spikes`;

    /**
     * Renders an individual spike item
     * Displays timestamp, direction, and magnitude of change
     * 
     * @param {Object} item - Spike data object
     * @param {number} index - Item index in list
     * @returns {JSX.Element} Rendered spike item
     */
    const renderSpikeItem = ({ item, index }) => {
        // Format timestamp for display
        const date = new Date(item.timestamp);
        const formattedDate = date.toLocaleDateString();
        const formattedTime = date.toLocaleTimeString();
        
        // Calculate display values
        const changeValue = `${item.change}${item.unit}`;
        const isRising = item.direction === 'rising';
        const iconName = isRising ? 'arrow-up-bold' : 'arrow-down-bold';
        const iconColor = isRising ? '#ef4444' : '#22c55e';

        return (
            <View style={styles.spikeItem}>
        {isGlobalView && item.observationTitle && (
          <Text style={styles.spikeSensorTitle}>{item.observationTitle}</Text>
        )}
        <View style={styles.spikeHeader}>
          <View style={styles.spikeDirection}>
            <Icon name={iconName} size={18} color={iconColor} />
            <Text style={[styles.spikeDirectionText, { color: iconColor }]}>
              {isRising ? 'Rising' : 'Falling'}
            </Text>
          </View>
          <Text style={styles.spikeTimestamp}>
            {formattedDate}, {formattedTime}
          </Text>
        </View>
        <View style={styles.spikeDetails}>
          <Text style={styles.spikeChangeText}>
            Change: <Text style={styles.spikeChangeValue}>{changeValue}</Text> in {item.timeWindowMinutes} minutes
          </Text>
          <Text style={styles.spikeFromTo}>
            From {formatDecimal(item.from)} to {formatDecimal(item.to)}
          </Text>
          {item.percentChange && (
            <Text style={styles.spikeChangePercent}>
              {item.percentChange}% change (±{item.stdDev} std dev)
            </Text>
          )}
        </View>
      </View>
        );
    };

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.modalOverlay}>
                {/* Modal content container with conditional styling for global view */}
                <View style={[
                    styles.modalContent,
                    isGlobalView && styles.globalSpikesModalContent
                ]}>
                    {/* Modal header with title and close button */}
                    <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={onClose}
            >
              <Icon name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Modal body with loading, empty, or spike list states */}
          <View style={styles.modalBody}>
            {loading ? (
              // Loading state indicator
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={COLORS.blue} />
                <Text style={styles.loadingText}>Loading spikes data...</Text>
              </View>
            ) : spikes.length === 0 ? (
              // Empty state message
              <View style={styles.emptyContainer}>
                <Icon name="chart-bell-curve" size={40} color={COLORS.blue + "50"} />
                <Text style={styles.emptyText}>
                  No significant spikes detected
                </Text>
                <Text style={styles.emptySubtext}>
                  Spikes are detected when sensor values change dramatically in a short period
                </Text>
              </View>
            ) : (
              // Spike list with virtualised scrolling
              <FlatList
                data={spikes}
                renderItem={renderSpikeItem}
                keyExtractor={(_, index) => `spike-${index}`}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>

          {/* Modal footer with action buttons */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.modalButton, 
                styles.clearSpikesButton, 
                spikes.length === 0 && styles.disabledButton
              ]}
              onPress={onClearSpikes}
              disabled={spikes.length === 0}
            >
              <View style={styles.buttonContentWrapper}>
                <Icon name="delete-sweep" size={16} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.buttonText}>
                  {isGlobalView ? 'Clear All' : 'Clear'}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.closeButton]}
              onPress={onClose}
            >
              <Text style={styles.buttonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

/**
 * Component styles
 * Organised by modal sections:
 * - Modal overlay and container
 * - Header, body, and footer sections
 * - Button styles and states
 * - List items and content displays
 * - Loading and empty states
 */
const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  modalContent: {
    width: "90%",
    backgroundColor: "#ffffff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10
  },
  globalSpikesModalContent: {
    maxHeight: '80%', // Make sure it doesn't take up the whole screen
  },
  modalHeader: {
    backgroundColor: COLORS.blue,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#ffffff",
    flex: 1,
    paddingRight: 10
  },
  modalCloseButton: {
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 20,
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center"
  },
  modalBody: {
    padding: 16,
    minHeight: 200,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.blue + '20',
    backgroundColor: '#f5f7fa',
  },
  modalButton: {
    width: '48%',     // Fixed width percentage
    height: 36,       // Fixed height
    paddingVertical: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  clearSpikesButton: {
    backgroundColor: '#ef4444',
    marginRight: 8,
  },
  closeButton: {
    backgroundColor: COLORS.blue,
    marginLeft: 8,
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonContentWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '500',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: COLORS.blue,
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.blue + "90",
    textAlign: 'center',
    fontWeight: '500',
  },
  emptySubtext: {
    marginTop: 8,
    fontSize: 14,
    color: COLORS.blue + "70",
    textAlign: 'center',
  },
  listContent: {
    paddingVertical: 8,
  },
  spikeItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  spikeSensorTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 4,
  },
  spikeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  spikeDirection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  spikeDirectionText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  spikeTimestamp: {
    fontSize: 12,
    color: '#64748b',
  },
  spikeDetails: {
    marginBottom: 8,
  },
  spikeChangeText: {
    fontSize: 14,
    color: '#334155',
    marginBottom: 4,
  },
  spikeChangeValue: {
    fontWeight: '700',
  },
  spikeFromTo: {
    fontSize: 14,
    color: '#334155',
    marginBottom: 4,
  },
  spikeChangePercent: {
    fontSize: 12,
    color: '#64748b',
    fontStyle: 'italic',
  },
});

export default SpikesModal;
