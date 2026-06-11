/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Screen component for real-time sensor monitoring and data visualisation.
 * Provides comprehensive data display, filtering, and interaction capabilities.
 */

import React, { useState, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Modal,
  FlatList,
  ToastAndroid
} from "react-native";
import { connect } from "react-redux";
import BottomNavigation from "../components/navigation/BottomNavigation";
import COLORS from '../theme/colors';
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import styles
import styles from '../styles/UpdatesScreenStyles';

// Import custom hook
import useObservations from "../hooks/useObservations";
import ThresholdNotificationService from '../service/ThresholdNotificationService';
import store from "../config/store";
import { formatDecimal } from '../utils/FormatUtils';

// Import components
import SensorCard from "../components/sensors/SensorCard";
import SortMenu from "../components/ui/SortMenu";
import SpikesModal from "../components/ui/SpikesModal";

/**
 * Removes observations without corresponding requests
 * Cleans up both Redux state and AsyncStorage
 * Handles error cases silently to prevent UI disruption
 */
const cleanupOrphanedObservations = async () => {
  try {
    const rawObservations = store.getState().observation.observationList;
    const requests = store.getState().request.requestList;
    
    // Find observations without matching requests
    const orphaned = rawObservations.filter(obs => 
      obs.requestId && !requests.some(req => req.uuid === obs.requestId)
    );
    
    if (orphaned.length > 0) {
      
      // Remove from Redux state
      orphaned.forEach(obs => {
        store.dispatch({ type: 'REMOVE_OBSERVATION', observation: obs });
      });
      
      // Clean up from AsyncStorage
      try {
        // Get unique request IDs
        const orphanedRequestIds = [...new Set(orphaned.map(o => o.requestId))];
        
        // Clean up observation_historical_data
        const historyRaw = await AsyncStorage.getItem('observation_historical_data');
        if (historyRaw) {
          const historyData = JSON.parse(historyRaw);
          const cleanedHistory = Object.fromEntries(
            Object.entries(historyData).filter(([key]) => 
              !orphanedRequestIds.some(id => key.startsWith(id))
            )
          );
          await AsyncStorage.setItem('observation_historical_data', JSON.stringify(cleanedHistory));
        }
        
      } catch (storageError) {
        // Silent error handling
      }
    } 
  } catch (error) {
    // Silent error handling
  }
};

/**
 * Updates Screen Component
 * Provides real-time monitoring interface for sensor data
 * Features:
 * - Live data visualisation
 * - Threshold monitoring
 * - Spike detection
 * - Data sorting and filtering
 * - Historical data viewing
 * 
 * @param {Object} messages - Localised text strings
 * @param {Array} observationList - Current sensor observations
 * @param {Array} requestList - Active monitoring requests
 * @param {Object} navigation - Navigation object for screen transitions
 */
const UpdatesScreen = ({
    messages,
    observationList,
    requestList,
    navigation
}) => {
    /**
     * State Management
     * Controls UI elements and modal visibility
     */
    const [howToModalVisible, setHowToModalVisible] = useState(false);
    const [clearAllModalVisible, setClearAllModalVisible] = useState(false);
    const [clearError, setClearError] = useState(null);
    const [clearingData, setClearingData] = useState(false);
    const [thresholdAlertsVisible, setThresholdAlertsVisible] = useState(false);
    const [thresholdAlerts, setThresholdAlerts] = useState([]);
    const [componentError, setComponentError] = useState(null);
    const [showGlobalSpikesModal, setShowGlobalSpikesModal] = useState(false);
    const [showSortMenu, setShowSortMenu] = useState(false);
    const [sortButtonLayout, setSortButtonLayout] = useState(null);
    const [showFullLocation, setShowFullLocation] = useState(false);
    const [selectedLocation, setSelectedLocation] = useState("");
    const [showAveragingInfo, setShowAveragingInfo] = useState(false);
    const [selectedLocationType, setSelectedLocationType] = useState("");
    const sortButtonRef = useRef(null);

    // Add this effect at the top of your component
    React.useEffect(() => {
      cleanupOrphanedObservations();
    }, []);
    
    // Default values if hook fails
    const defaultHookValues = {
      observations: [],
      loading: false,
      timeRanges: {},
      visibleGraphs: {},
      sortMethod: 'lastUpdate',
      spikesData: { spikes: [] },
      spikesLoading: false,
      toggleGraph: () => {},
      toggleAllGraphs: () => {},
      changeTimeRange: () => {},
      changeSortMethod: () => {},
      clearAllData: () => {},
      viewSpikes: () => {},
      clearSpikeData: () => {},
      getVisibleDataPoints: () => ({ values: [], timestamps: [] }),
      formatTime: (time) => time,
      refreshData: () => {},
      backgroundMonitoringEnabled: false,
      toggleBackgroundMonitoring: () => {}
    };
    
    // Call hooks unconditionally at the top level
    // Always call the hook without any conditional logic around it
    const hookResult = useObservations(observationList, requestList) || defaultHookValues;
    
    // Handle any errors after the hook has been called
    React.useEffect(() => {
      if (hookResult.error) {
        setComponentError(hookResult.error);
        console.error("Error in useObservations hook:", hookResult.error);
      }
    }, [hookResult.error]);
    
    // Handle any errors from the hook in an effect
    React.useEffect(() => {
      if (hookResult.error) {
        setComponentError(hookResult.error);
      }
    }, [hookResult.error]);

    const {
      observations,
      loading,
      timeRanges,
      visibleGraphs,
      sortMethod,
      spikesData,
      spikesLoading,
      toggleGraph,
      toggleAllGraphs,
      changeTimeRange,
      changeSortMethod,
      clearAllData,
      viewSpikes,
      clearSpikeData,
      getVisibleDataPoints,
      formatTime,
      refreshData,
      backgroundMonitoringEnabled,
      toggleBackgroundMonitoring
    } = hookResult;

    // If there's a component error, show fallback UI
    if (componentError) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.errorContainer}>
            <Icon name="alert-circle" size={48} color={COLORS.orange} />
            <Text style={styles.errorTitle}>Something went wrong</Text>
            <Text style={styles.errorMessage}>
              The monitoring screen encountered an error. Please try refreshing.
            </Text>
            <TouchableOpacity
              style={styles.refreshButton}
              onPress={() => {
                setComponentError(null);
                navigation.replace('Updates');
              }}
            >
              <Text style={styles.refreshButtonText}>Refresh</Text>
            </TouchableOpacity>
          </View>
          <BottomNavigation navigation={navigation} />
        </SafeAreaView>
      );
    }

    /**
     * Handles data refresh requests
     * Updates observation data whilst maintaining existing state
     */
    const handleRefresh = () => {
      // Use refreshData with false to prevent clearing existing data
      refreshData(false);
    };
    /**
    /**
       * Modal Control Functions
       * Handle visibility and interaction states
       */
      const toggleSortMenu = () => {
        if (!showSortMenu) {
          sortButtonRef.current.measure((fx, fy, w, h, px, py) => {
            setSortButtonLayout({ x: px, y: py, width: w, height: h });
            setShowSortMenu(true);
          });
        } else setShowSortMenu(false);
      };
    const handleSortSelection = (m) => {
      setShowSortMenu(false);
      changeSortMethod(m);
    };

    // Location details modal
    const showLocationDetails = (loc) => {
      setSelectedLocation(loc);
      setShowFullLocation(true);
    };

    // Averaging info modal handler
    const handleShowAveragingInfo = (lt) => {
      setSelectedLocationType(lt);
      setShowAveragingInfo(true);
    };

    // Global spikes handlers
    const handleViewAllSpikes = () => {
      setShowGlobalSpikesModal(true);
    };
    
    const handleCloseGlobalSpikes = () => {
      setShowGlobalSpikesModal(false);
    };
    
    // Clear all data handler
    const handleClearAllData = () => {
      setClearAllModalVisible(true);
    };

    // Empty / waiting state
    const renderEmptyMessage = () => {
    // Filter out deleted requests
    const activeRequests = requestList.filter(req => !req.deleted);
    if (activeRequests.length > 0) {
      // Show waiting message
      return (
        <View style={styles.waitingContainer}>
          <ActivityIndicator size="large" color={COLORS.orange} />
          <Text style={styles.waitingTitle}>Waiting for sensor data...</Text>
          <Text style={styles.waitingText}>
            Your service requests are active, but no sensor data has been
            received yet. This could take a few minutes.
          </Text>
          <TouchableOpacity
            style={styles.refreshDataButton}
            onPress={() => refreshData(true)}  // Pass true to force refresh with clearing
          >
            <Icon name="refresh" size={16} color="#fff" />
            <Text style={styles.refreshDataText}>Refresh Data</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.emptyState}>
        <Icon name="chart-line-variant" size={48} color={COLORS.blue + "60"} />
        <Text style={styles.emptyStateText}>
          No monitoring data available
        </Text>
        <Text style={styles.emptyStateSubText}>
          Submit a service request from the Service Selection screen to start
          monitoring sensor data
        </Text>
      </View>
    );
  };

    const areAllGraphsHidden = () =>
      Object.values(visibleGraphs).every((v) => !v);

    /**
     * Handles data clearing confirmation
     * Manages loading states and error handling
     */
    const handleConfirmClearData = async () => {
      // If no observations, just close the modal
      if (observations.length === 0) {
        setClearAllModalVisible(false);
        return;
      }
      
      try {
        setClearingData(true);
        setClearError(null);
        
        // Call clearAllData and wait for it to complete
        await Promise.resolve().then(async () => {
          try {
            await clearAllData();
            // Success!
          } catch (innerError) {
            throw innerError; // Re-throw to be caught by outer catch
          }
        });
        
        // Only close the modal if successful
        setClearAllModalVisible(false);
      } catch (error) {
        setClearError('An error occurred while clearing data. The app will now refresh.');
        
        // Instead of keeping the modal open on error, schedule a refresh after a brief delay
        setTimeout(() => {
          setClearAllModalVisible(false);
          refreshData(false); // Refresh without clearing to get clean state
        }, 2000);
      } finally {
        setClearingData(false);
      }
    };

    /**
     * Checks if graph data is valid for display
     * Ensures data integrity before rendering
     * 
     * @param {Object} gd - Graph data object
     * @returns {boolean} Whether data is valid for display
     */
    const hasValidGraphData = (gd) =>
      gd && gd.values && gd.timestamps && 
      gd.values.length > 0 && gd.timestamps.length > 0;

    /**
     * Modal Rendering Functions
     * Generate modular interface components
     */
    const renderHowToModal = () => {
      return (
        <Modal
          animationType="fade"
          transparent={true}
          visible={howToModalVisible}
          onRequestClose={() => setHowToModalVisible(false)}
        >
          <View style={styles.howToModalOverlay}>
            <View style={styles.howToModalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.howToHeaderTitle}>How To Use Monitor</Text>
                <TouchableOpacity
                  onPress={() => setHowToModalVisible(false)}
                  style={styles.modalCloseButton}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              
              <ScrollView
                style={styles.howToModalContent}
                contentContainerStyle={styles.howToModalContentContainer}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.howToDescription}>
                  The Monitor screen displays real-time data from your active service requests.
                </Text>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="sort" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Sorting Options</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    Use the Sort button to organize requests by last updated, newest, type, or alphabetical order.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="eye" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Show/Hide Graphs</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    Toggle visibility of all graphs at once, or control individual graphs with the Show/Hide Graph button on each card.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="chart-bell-curve" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Spikes Detection</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    View significant changes in sensor data by tapping on "View Spikes" for individual requests or view all spikes across requests.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="calendar-range" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Time Range</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    Select different time periods (day, week, month, or all) to view historical data for each request.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="bell-alert" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Threshold Alerts</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    View threshold alerts when sensor values exceed your defined limits. Access alert history by tapping the "Threshold Alerts" button.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="cog" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Settings</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    Tap the Settings button to configure background monitoring, notification preferences, and threshold alert settings for your service requests.
                  </Text>
                </View>
                
                <View style={styles.howToSectionCard}>
                  <View style={styles.howToSectionHeader}>
                    <Icon name="delete-sweep" size={22} color={COLORS.blue} />
                    <Text style={styles.howToSectionTitle}>Clear Data</Text>
                  </View>
                  <Text style={styles.howToSectionText}>
                    Use the Clear All button to remove monitoring data when needed. This action cannot be undone.
                  </Text>
                </View>
              </ScrollView>
              
              <View style={styles.howToModalFooter}>
                <TouchableOpacity
                  style={styles.howToModalActionButton}
                  onPress={() => setHowToModalVisible(false)}
                >
                  <Text style={styles.howToModalButtonText}>Got It</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      );
    };

    const renderClearAllModal = () => {
      const noDataAvailable = observations.length === 0;
      
      return (
        <Modal
          animationType="fade"
          transparent={true}
          visible={clearAllModalVisible}
          onRequestClose={() => {
            if (!clearingData) {
              setClearAllModalVisible(false);
              setClearError(null);
            }
          }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Clear All Data</Text>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  disabled={clearingData}
                  onPress={() => {
                    setClearAllModalVisible(false);
                    setClearError(null);
                  }}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                {noDataAvailable ? (
                  <Icon 
                    name="information-outline" 
                    size={48} 
                    color={COLORS.blue} 
                    style={styles.modalIcon}
                  />
                ) : (
                  <Icon 
                    name="alert-circle-outline" 
                    size={48} 
                    color={COLORS.orange} 
                    style={styles.modalIcon}
                  />
                )}
                
                <Text style={styles.modalMessage}>
                  {noDataAvailable 
                    ? "There is no monitoring data available to clear." 
                    : "Do you want to clear all monitoring data? This action cannot be undone."}
                </Text>
                
                {clearError && (
                  <View style={styles.errorContainer}>
                    <Icon name="alert-circle" size={18} color="#ef4444" style={{marginRight: 6}} />
                    <Text style={styles.errorText}>{clearError}</Text>
                  </View>
                )}
                
                <View style={styles.modalButtonContainer}>
                  {noDataAvailable ? (
                    <TouchableOpacity
                      style={styles.fullWidthButton}
                      onPress={() => {
                        setClearAllModalVisible(false);
                        setClearError(null);
                      }}
                    >
                      <Text style={styles.fullWidthButtonText}>Close</Text>
                    </TouchableOpacity>
                  ) : (
                    <>
                      <TouchableOpacity
                        style={styles.cancelButton}
                        disabled={clearingData}
                        onPress={() => {
                          setClearAllModalVisible(false);
                          setClearError(null);
                        }}
                      >
                        <Text style={styles.cancelButtonText}>Cancel</Text>
                      </TouchableOpacity>
                      
                      <TouchableOpacity
                        style={[
                          styles.clearButton,
                          clearingData && styles.disabledButton
                        ]}
                        disabled={clearingData}
                        onPress={handleConfirmClearData}
                      >
                        {clearingData ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Text style={styles.clearButtonText}>Clear Data</Text>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </View>
            </View>
          </View>
        </Modal>
      );
    };

    /**
     * Threshold Alert Management
     * Handles alert display and interactions
     */
    const viewThresholdAlerts = () => {
      const alerts = ThresholdNotificationService.getThresholdHistory();
      setThresholdAlerts(alerts);
      setThresholdAlertsVisible(true);
    };

    // Add this modal renderer function
    const renderThresholdAlertsModal = () => (
      <Modal
        animationType="fade"
        transparent={true}
        visible={thresholdAlertsVisible}
        onRequestClose={() => setThresholdAlertsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.thresholdModalWrapper]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Threshold Alerts</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setThresholdAlertsVisible(false)}
              >
                <Icon name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.thresholdModalContainerFix}>
              {thresholdAlerts.length > 0 ? (
                <FlatList
                  data={thresholdAlerts.sort((a, b) => b.timestamp - a.timestamp)}
                  keyExtractor={(item, index) => `threshold-${item.timestamp || index}`}
                  style={styles.thresholdAlertsListFix}
                  contentContainerStyle={{paddingBottom: 10}}
                  showsVerticalScrollIndicator={true}
                  renderItem={({item}) => (
                    // Same renderItem code as before
                    <View style={styles.thresholdAlertItem}>
                      {/* Keep existing item content */}
                      <View style={styles.thresholdAlertHeader}>
                        <View style={styles.thresholdTypeContainer}>
                          <Icon name="thermometer" size={16} color="#FF9800" style={styles.thresholdTypeIcon} />
                          <Text style={styles.thresholdSensorType}>{item.sensorType || item.featureOfInterest}</Text>
                        </View>
                        <Text style={styles.thresholdTimestamp}>
                          {new Date(item.timestamp).toLocaleString()}
                        </Text>
                      </View>
                      
                      <View style={styles.thresholdDetailsContainer}>
                        <Text style={styles.thresholdAlertValue}>
                          Value: <Text style={styles.valueHighlight}>{formatDecimal(item.value)}</Text> 
                        </Text>
                        <Text style={styles.thresholdLabel}>
                          exceeded threshold: {formatDecimal(item.threshold)}
                        </Text>
                      </View>
                      
                      {item.location && (
                        <View style={styles.thresholdLocationContainer}>
                          <Icon name="map-marker" size={14} color="#666" style={{marginRight: 4}} />
                          <Text style={styles.thresholdLocation}>{item.location}</Text>
                        </View>
                      )}
                      
                      <View style={styles.thresholdActionContainer}>
                        <TouchableOpacity 
                          style={styles.deleteAlertButton}
                          onPress={() => {
                            ThresholdNotificationService.deleteThresholdAlert(
                              item.requestId, 
                              item.timestamp
                            );
                            ToastAndroid.show('Alert deleted', ToastAndroid.SHORT);
                          }}
                        >
                          <Icon name="delete-outline" size={16} color="#d32f2f" />
                          <Text style={styles.deleteAlertText}>Delete</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                />
              ) : (
                <View style={styles.emptyThresholds}>
                  <Icon name="bell-off" size={48} color="#ccc" />
                  <Text style={styles.emptyThresholdsText}>No threshold alerts yet</Text>
                </View>
              )}
            </View>
            
            {thresholdAlerts.length > 0 && (
              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setThresholdAlertsVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>Close</Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={styles.dangerButton}
                  onPress={() => {
                    ThresholdNotificationService.clearThresholdAlerts();
                    ToastAndroid.show('All alerts cleared', ToastAndroid.SHORT);
                  }}
                >
                  <Icon name="delete-sweep" size={16} color="#fff" style={{marginRight: 4}} />
                  <Text style={styles.dangerButtonText}>Clear All</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    );

// Deduplicate observations by key - Always call useMemo regardless of conditions
const uniqueObservations = React.useMemo(() => {
  // If there are no observations or there's a component error, return empty array
  if (componentError || !observations || observations.length === 0) {
    return [];
  }
  
  // First group observations by their sensor type and location, ignoring isExternal differences
  const sensorGroups = {};
  
  observations.forEach(obs => {
    // Create a stable key using just the sensor info, not the full requestId details
    const stableKey = `${obs.sensorType}:${obs.location}`.toLowerCase();
    
    if (!sensorGroups[stableKey]) {
      sensorGroups[stableKey] = [];
    }
    sensorGroups[stableKey].push(obs);
  });
  
  // Then from each group, take only the observation with the latest update
  return Object.values(sensorGroups).map(group => {
    return group.reduce((latest, current) => {
      return !latest || current.lastUpdate > latest.lastUpdate ? current : latest;
    }, null);
  });
}, [observations, componentError]);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconContainer}>
                <Image
                  source={require("../asset/image/graph.png")}
                  style={styles.headerIcon}
                />
              </View>
              <Text style={styles.headerTitle}>{messages.getUpdates}</Text>
            </View>
            <Text style={styles.headerSubtitle}>
              {messages.getUpdatesDefinition}
            </Text>
          </View>
        </View>

        {/* Controls */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.controlsScrollContainer}
          style={styles.stickyControlsContainer}
        >
          <TouchableOpacity
            ref={sortButtonRef}
            style={styles.controlButton}
            onPress={toggleSortMenu}
            activeOpacity={0.7}
          >
            <Icon name="sort" size={16} color={COLORS.blue} />
            <Text style={styles.controlButtonText}>Sort</Text>
            <Icon
              name={showSortMenu ? "chevron-up" : "chevron-down"}
              size={12}
              color={COLORS.blue}
              style={styles.sortIcon}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={toggleAllGraphs}
            activeOpacity={0.7}
          >
            <Icon
              name={areAllGraphsHidden() ? "eye" : "eye-off"}
              size={16}
              color={COLORS.blue}
            />
            <Text style={styles.controlButtonText}>
              {areAllGraphsHidden() ? "Show All" : "Hide All"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={handleViewAllSpikes}
            activeOpacity={0.7}
          >
            <Icon name="chart-bell-curve" size={16} color={COLORS.blue} />
            <Text style={styles.controlButtonText}>View Spikes</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={viewThresholdAlerts}
            activeOpacity={0.7}
          >
            <Icon name="bell-alert" size={16} color={COLORS.blue} />
            <Text style={styles.controlButtonText}>Threshold Alerts</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={handleClearAllData}
            activeOpacity={0.7}
          >
            <Icon name="delete-sweep" size={16} color={COLORS.blue} />
            <Text style={styles.controlButtonText}>Clear All</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlButton}
            onPress={() => navigation.navigate("Settings")}
            activeOpacity={0.7}
          >
            <Icon name="cog" size={16} color={COLORS.blue} />
            <Text style={styles.controlButtonText}>Settings</Text>
          </TouchableOpacity>
        </ScrollView>

        <SortMenu
          visible={showSortMenu}
          position={sortButtonLayout}
          currentSortMethod={sortMethod}
          onSortSelect={handleSortSelection}
          onClose={() => setShowSortMenu(false)}
        />

        {/* Main content */}
        <ScrollView
          style={styles.content}
          contentContainerStyle={styles.contentContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={handleRefresh}
              colors={[COLORS.blue]}
              progressViewOffset={20}
            />
          }
        >
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.blue} />
              <Text style={styles.loadingText}>Loading data...</Text>
            </View>
          ) : observations.length > 0 ? (
            uniqueObservations.map((obs) => {
              const gd = getVisibleDataPoints ? getVisibleDataPoints(obs.key) : { values: [], timestamps: [] };
              return (
                <SensorCard
                  key={obs.key}
                  observation={obs}
                  isGraphVisible={visibleGraphs[obs.key]}
                  timeRange={timeRanges[obs.key] || "day"}
                  onToggleGraph={() => toggleGraph(obs.key)}
                  onChangeTimeRange={changeTimeRange}
                  onViewSpikes={() => viewSpikes(obs)}
                  onShowLocationDetails={showLocationDetails}
                  onShowAveragingInfo={handleShowAveragingInfo}
                  graphData={gd}
                  formatTime={formatTime}
                  hasValidData={hasValidGraphData(gd)}
                />
              );
            })
          ) : (
            renderEmptyMessage()
          )}
        </ScrollView>

        {/* Location Details Modal */}
        <Modal
          animationType="fade"
          transparent
          visible={showFullLocation}
          onRequestClose={() => setShowFullLocation(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Location Details</Text>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setShowFullLocation(false)}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <Text style={styles.locationDetails}>{selectedLocation}</Text>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowFullLocation(false)}
                >
                  <Text style={styles.closeButtonText}>Close</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Averaging Info Modal */}
        <Modal
          animationType="fade"
          transparent
          visible={showAveragingInfo}
          onRequestClose={() => setShowAveragingInfo(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>
                  How {selectedLocationType} Averaging Works
                </Text>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setShowAveragingInfo(false)}
                >
                  <Icon name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              <View style={styles.modalBody}>
                <View style={styles.infoContentContainer}>
                  {[
                    `Data from all sensors in the same ${selectedLocationType} is collected.`,
                    "The most recent reading from each sensor is used.",
                    "An average value is calculated from all sensors.",
                    "The highest and lowest values are tracked to show the range across sensors.",
                    "Smoothing is applied to reduce fluctuations and improve readability."
                  ].map((step, i) => (
                    <View key={i} style={styles.infoStep}>
                      <View style={styles.infoStepNumber}>
                        <Text style={styles.infoStepNumberText}>{i + 1}</Text>
                      </View>
                      <Text style={styles.infoStepText}>{step}</Text>
                    </View>
                  ))}
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowAveragingInfo(false)}
                >
                  <Text style={styles.closeButtonText}>Got it</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Spikes Modal */}
        <SpikesModal
          visible={!!spikesData.observation}
          onClose={() => viewSpikes(null)}
          spikes={spikesData.spikes || []}
          loading={spikesLoading}
          sensorType={spikesData.observation?.sensorType}
          observationTitle={spikesData.observation?.title}
          isGlobalView={false}
          onClearSpikes={() => clearSpikeData(spikesData.observation?.key)}
        />

        {/* Global Spikes Modal */}
        <SpikesModal
          visible={showGlobalSpikesModal}
          onClose={handleCloseGlobalSpikes}
          spikes={spikesData.spikes || []}
          loading={spikesLoading}
          isGlobalView={true}
          onClearSpikes={() => clearSpikeData(null)}
        />

        <BottomNavigation navigation={navigation} />

        {/* Floating help button */}
        <TouchableOpacity
          style={styles.fabHelpButton}
          activeOpacity={0.8}
          onPress={() => setHowToModalVisible(true)}
        >
          <Icon name="help-circle-outline" size={24} color="#FFF" />
        </TouchableOpacity>

        {/* How To Modal */}
        {renderHowToModal()}
        
        {/* Clear All Confirmation Modal */}
        {renderClearAllModal()}

        {/* Threshold Alerts Modal */}
        {renderThresholdAlertsModal()}
      </SafeAreaView>
    );
};

const mapStateToProps = (state) => ({
  messages: state.language.messages,
  observationList: state.observation.observationList,
  deviceList: state.device.deviceList,
  responseList: state.response.responseList,
  requestList: state.request.requestList
});

export default connect(mapStateToProps)(UpdatesScreen);
