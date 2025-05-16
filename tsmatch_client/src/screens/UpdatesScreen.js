/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Displays real-time and historical sensor data using graphs,
 * spikes detection, sorting, and interactive controls for monitoring requests.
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
  FlatList
} from "react-native";
import { connect } from "react-redux";
import BottomNavigation from "../components/navigation/BottomNavigation";
import EStyleSheet from "react-native-extended-stylesheet";
import COLORS from '../theme/colors';
import Icon from "react-native-vector-icons/MaterialCommunityIcons";

// Import custom hook
import useObservations from "../hooks/useObservations";
import ThresholdNotificationService from '../service/ThresholdNotificationService';

// Import components
import SensorCard from "../components/sensors/SensorCard";
import SortMenu from "../components/ui/SortMenu";
import SpikesModal from "../components/ui/SpikesModal";

const UpdatesScreen = ({
  messages,
  observationList,
  requestList,
  navigation
}) => {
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
    refreshData
  } = useObservations(observationList, requestList);

  // Add state for How To modal
  const [howToModalVisible, setHowToModalVisible] = useState(false);
  // Add state for Clear All modal
  const [clearAllModalVisible, setClearAllModalVisible] = useState(false);
  // Add state for tracking errors
  const [clearError, setClearError] = useState(null);
  // Add state to track loading state during clear operation
  const [clearingData, setClearingData] = useState(false);
  // Add state for threshold alerts modal
  const [thresholdAlertsVisible, setThresholdAlertsVisible] = useState(false);
  const [thresholdAlerts, setThresholdAlerts] = useState([]);

  // Replace the handleRefresh function with one that calls refreshData
  const handleRefresh = () => {
    // Use refreshData with false to prevent clearing existing data
    refreshData(false);
  };

  // Diagnostics banner
  console.log(
    "🔍 rawObs:", observationList.length,
    "reqList:", requestList.length,
    "gotObs:", observations.length
  );

  const clearAllSpikeData = () => {
    if (typeof clearSpikeData === "function") clearSpikeData();
  };

  // Global spikes modal
  const [showGlobalSpikesModal, setShowGlobalSpikesModal] = useState(false);
  const handleViewAllSpikes = () => {
    setShowGlobalSpikesModal(true);
    
    // Instead of calling the missing viewAllSpikes function,
    // we'll use the existing viewSpikes with null to indicate we want all spikes
    if (typeof viewSpikes === "function") {
      viewSpikes(null, true); // Pass a second parameter to indicate "all spikes" mode
    }
  };
  const handleCloseGlobalSpikes = () => {
    setShowGlobalSpikesModal(false);
    viewSpikes(null);
  };

  // Sort menu
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [sortButtonLayout, setSortButtonLayout] = useState(null);
  const sortButtonRef = useRef(null);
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
  const [showFullLocation, setShowFullLocation] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState("");
  const showLocationDetails = (loc) => {
    setSelectedLocation(loc);
    setShowFullLocation(true);
  };

  // Averaging info modal
  const [showAveragingInfo, setShowAveragingInfo] = useState(false);
  const [selectedLocationType, setSelectedLocationType] = useState("");
  const handleShowAveragingInfo = (lt) => {
    setSelectedLocationType(lt);
    setShowAveragingInfo(true);
  };

  // Empty / waiting state
  const renderEmptyMessage = () => {
    if (requestList.length > 0) {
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

  const handleClearAllData = () => {
    // Check if there's actually data to clear
    if (observations.length === 0) {
      // Show a message that there's no data to clear
      setClearError("No data available to clear");
      setClearAllModalVisible(true);
      return;
    }
    
    // Reset error state and show the custom modal 
    setClearError(null);
    setClearAllModalVisible(true);
  };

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
      // Wrap with try/catch since clearAllData may be throwing errors
      await Promise.resolve().then(async () => {
        try {
          await clearAllData();
          // Success!
        } catch (innerError) {
          console.error('Inner error in clearAllData:', innerError);
          throw innerError; // Re-throw to be caught by outer catch
        }
      });
      
      // Only close the modal if successful
      setClearAllModalVisible(false);
    } catch (error) {
      console.error('Error clearing data:', error);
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

  const hasValidGraphData = (gd) =>
    gd && gd.values && gd.timestamps && 
    gd.values.length > 0 && gd.timestamps.length > 0;

  // How To modal renderer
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

  // Clear All confirmation modal renderer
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

  // Function to view threshold alerts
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
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Threshold Alerts</Text>
            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setThresholdAlertsVisible(false)}
            >
              <Icon name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={styles.modalBody}>
            {thresholdAlerts.length > 0 ? (
              <FlatList
                data={thresholdAlerts.sort((a, b) => b.timestamp - a.timestamp)}
                keyExtractor={(item, index) => `threshold-${index}`}
                renderItem={({item}) => (
                  <View style={styles.thresholdAlertItem}>
                    <View style={styles.thresholdAlertHeader}>
                      <Text style={styles.thresholdSensorType}>{item.sensorType}</Text>
                      <Text style={styles.thresholdTimestamp}>
                        {new Date(item.timestamp).toLocaleString()}
                      </Text>
                    </View>
                    <Text style={styles.thresholdAlertValue}>
                      Value: <Text style={styles.valueHighlight}>{item.value}</Text> exceeded threshold: {item.threshold}
                    </Text>
                    {item.location && (
                      <Text style={styles.thresholdLocation}>Location: {item.location}</Text>
                    )}
                  </View>
                )}
              />
            ) : (
              <View style={styles.emptyThresholds}>
                <Icon name="bell-off" size={48} color="#ccc" />
                <Text style={styles.emptyThresholdsText}>No threshold alerts yet</Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setThresholdAlertsVisible(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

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
            onRefresh={handleRefresh}  // Use our new handleRefresh function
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
          observations.map((obs, idx) => {
            const gd = getVisibleDataPoints ? getVisibleDataPoints(obs.key) : { values: [], timestamps: [] };
            return (
              <SensorCard
                key={obs.key}
                observation={obs}
                index={idx}
                isGraphVisible={visibleGraphs[idx]}
                timeRange={timeRanges[obs.key] || "day"}
                onToggleGraph={() => toggleGraph(idx)}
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
        onClearSpikes={clearAllSpikeData}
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

const styles = EStyleSheet.create({
  container: { flex: 1, backgroundColor: "#f5f5f5" },
  header: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5
  },
  headerContent: { alignItems: "center" },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4
  },
  headerIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10
  },
  headerIcon: { width: 28, height: 28, resizeMode: "contain" },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    textAlign: "center",
    marginBottom: 4
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#fff",
    textAlign: "center"
  },
  stickyControlsContainer: {
    flexDirection: "row",
    backgroundColor: "#f5f5f5",
    zIndex: 10,
    paddingVertical: 4,
    paddingTop: 4,
    paddingBottom: 8,
    marginBottom: 0,
    maxHeight: 44,
    paddingHorizontal: 0
  },
  controlsScrollContainer: { 
    paddingVertical: 4,
    paddingBottom: 8,
    paddingHorizontal: 8,
  },
  controlButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginHorizontal: 4,
    minWidth: 90,
    height: 36,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  controlButtonText: { 
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.blue, 
    marginLeft: 6,
    opacity: 1,
  },
  sortIcon: { marginLeft: 2 },
  content: { flex: 1 },
  contentContainer: { 
    paddingHorizontal: 16, 
    paddingTop: 0, 
    paddingBottom: 8 
  },
  loadingContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.blue,
    marginTop: 16,
    fontWeight: "500"
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4
  },
  emptyStateText: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.blue,
    marginTop: 20
  },
  emptyStateSubText: {
    fontSize: 14,
    color: COLORS.blue + "90",
    textAlign: "center",
    marginTop: 8,
    maxWidth: "80%"
  },
  waitingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    backgroundColor: "#fff",
    borderRadius: 16,
    marginTop: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
    padding: 20
  },
  waitingTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: COLORS.orange,
    marginTop: 20,
    marginBottom: 8
  },
  waitingText: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20
  },
  refreshDataButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.blue,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8
  },
  refreshDataText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 8
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  modalContent: {
    width: "90%",
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10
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
    color: "#fff",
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
  modalBody: { padding: 24 },
  locationDetails: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    lineHeight: 24,
    marginBottom: 24
  },
  infoContentContainer: { width: "100%", marginVertical: 10, padding: 5 },
  infoStep: { flexDirection: "row", alignItems: "flex-start", marginBottom: 16 },
  infoStepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
    marginTop: 1
  },
  infoStepNumberText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700"
  },
  infoStepText: { flex: 1, fontSize: 14, color: "#333", lineHeight: 22 },
  closeButton: {
    backgroundColor: COLORS.blue,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    width: "100%",
    alignItems: "center",
    marginTop: 12
  },
  closeButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "500"
  },
  // Add styles for How To modal
  fabHelpButton: {
    position: 'absolute',
    right: 16,
    bottom: 80,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.blue,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.27,
    shadowRadius: 4.65,
    zIndex: 999,
  },
  howToModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  howToModalContainer: {
    width: '90%',
    maxHeight: '80%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 24,
  },
  howToModalContent: {
    maxHeight: 400,
  },
  howToModalContentContainer: {
    padding: 16,
  },
  howToDescription: {
    fontSize: 15,
    color: '#2C3E50',
    marginBottom: 16,
    lineHeight: 22,
  },
  howToSectionCard: {
    backgroundColor: '#f5f7fa',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
  },
  howToSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  howToSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.blue,
    marginLeft: 8,
  },
  howToSectionText: {
    fontSize: 14,
    color: '#2C3E50',
    lineHeight: 20,
  },
  howToModalFooter: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.blue + '20',
    backgroundColor: '#f5f7fa',
  },
  howToModalActionButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  howToModalButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  howToHeaderTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    flex: 1,
    paddingRight: 10,
  },
  modalIcon: {
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalMessage: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  modalButtonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  cancelButton: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: COLORS.blue + '30',
    flex: 1,
    marginRight: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  cancelButtonText: {
    color: COLORS.blue,
    fontSize: 16,
    fontWeight: '500',
  },
  clearButton: {
    backgroundColor: '#ef4444',
    flex: 1,
    marginLeft: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
  },
  clearButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  fullWidthButton: {
    backgroundColor: COLORS.blue,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 8,
    width: '100%',
  },
  fullWidthButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 16,
    paddingHorizontal: 8,
    padding: 10,
    backgroundColor: '#FFEBEE',
    borderRadius: 6,
  },
  errorText: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '500',
    flex: 1,
  },
  // New styles for threshold alerts
  thresholdAlertItem: {
    backgroundColor: '#FFF9C4',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  thresholdAlertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  thresholdSensorType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  thresholdTimestamp: {
    fontSize: 12,
    color: '#666',
  },
  thresholdAlertValue: {
    fontSize: 15,
    color: '#333',
    marginBottom: 4,
  },
  valueHighlight: {
    color: '#d32f2f',
    fontWeight: '700',
  },
  thresholdLocation: {
    fontSize: 14,
    color: '#555',
    fontStyle: 'italic',
  },
  emptyThresholds: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyThresholdsText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
  },
});

const mapStateToProps = (state) => ({
  messages: state.language.messages,
  observationList: state.observation.observationList,
  deviceList: state.device.deviceList,
  responseList: state.response.responseList,
  requestList: state.request.requestList
});

export default connect(mapStateToProps)(UpdatesScreen);
