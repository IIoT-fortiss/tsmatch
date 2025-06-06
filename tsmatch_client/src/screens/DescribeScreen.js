/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Screen component for configuring and managing sensor monitoring services.
 * Provides interface for service selection, monitoring configuration, and request management.
 */

// React and React Native imports
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  Image,
  RefreshControl,
  ToastAndroid,
} from 'react-native';
import { connect, useSelector } from 'react-redux';
import BottomNavigation from '../components/navigation/BottomNavigation';
import COLORS from '../theme/colors';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { RequestItem } from '../components/ServiceComponents';

// Import the extracted hooks
import {
  useSensorAndDeviceStatus,
  useServiceRequests,
  useServiceSubmission,
  useAspectDeletion,
  useUIHelpers,
  useBrokerConnection
} from '../hooks/DescribeHooks';

// Import MQTTClientService for connection management
import MQTTClientService from '../service/MQTTClientService';

// Import styles from the separate file
import styles from '../styles/DescribeScreenStyles';

// Import components
import StatusAndAspects from '../components/StatusAndAspects';
import DescribeForm from '../components/DescribeForm';

// Import memoized selectors
import { 
  selectMessages, 
  selectDeviceList, 
  selectRequestList, 
  selectResponseList, 
  selectPendingDeleteRequests
} from '../store/selectors/index';
import { selectObservationList } from '../store/selectors/observationSelectors';

// Import components
import { 
  ToastNotification,
  FileBrowser 
} from '../components/ServiceComponents';

// Create memoized version of RequestItem for better performance
const MemoizedRequestItem = React.memo(RequestItem);

// ------------------------
// Main Describe Component
// ------------------------
/**
 * Describe Screen Component
 * Main interface for configuring and managing sensor monitoring services
 * 
 * Features:
 * - Service configuration form
 * - Active request monitoring
 * - MQTT connection management
 * - Background service control
 * - File-based service imports
 * 
 * @param {Object} route - Navigation route object containing optional parameters
 * @param {Object} navigation - Navigation object for screen transitions
 */
function Describe({ route, navigation }) {
  /**
   * Extract initial parameters from route
   * Supports pre-selection of devices and measurements
   */
  const {
    initialMeasurement = null,
    preSelectedDevice = null,
    device = null,
  } = route.params || {};

  /**
   * Redux State Management
   * Using memoised selectors for optimised performance
   */
  const messages = useSelector(selectMessages);
  const deviceList = useSelector(selectDeviceList);
  const requestList = useSelector(selectRequestList);
  const responseList = useSelector(selectResponseList);
  const observationList = useSelector(selectObservationList);
  const pendingDeleteRequests = useSelector(selectPendingDeleteRequests);
  
  // Use broker connection hook
  const { brokerState } = useBrokerConnection();
  
  // Add reconnecting state
  const reconnecting = useSelector(state => state.connection?.reconnecting || false);
  
  // Initialize measurement state
  const [measurementState, setMeasurementState] = useState({
    areaOfInterest: messages.perRoom,
    threshold: '30',
    selectedMeasurementType: initialMeasurement || (device?.name) || (preSelectedDevice?.name) || null,
    selectedMonitoringAspect: 'places',
    selectedMonitoringAspectDetail: 'environment',
    selectedDomain: 'buildingManagement',
    selectedDomainDetail: 'offices',
    monitoredAspectList: [],
    serviceRequestViaFile: false,
    pickedFileName: messages.fileNotSelected,
    pickedFileURI: null,
  });

  // Use the sensor and device status hook
  const { 
    sensorList, 
    isSensorActive, 
    calculateSensorActive, 
    isMounted, 
    setIsMounted,
    getActualSensorCount,
    sensorActiveCache
  } = useSensorAndDeviceStatus(deviceList, messages);

  // Use the service requests hook
  const { 
    getMonitoredAspectList, 
    createUpdateMonitoredAspectList, 
    setupDebouncedUpdate,
    getMonitoredAspectListText,
    debouncedUpdateRef,
    isUpdatingRef
  } = useServiceRequests(requestList, isMounted);

  // Create update function specifically for this component
  const updateMonitoredAspectList = React.useCallback(() => {
    return createUpdateMonitoredAspectList(measurementState, setMeasurementState);
  }, [createUpdateMonitoredAspectList, measurementState, setMeasurementState]);

  // Use aspect deletion hook
  const { deleteAspect } = useAspectDeletion(requestList, observationList);

  // Use service submission hook
  const { 
    submissionInProgress, 
    submissionResultModalVisible, 
    submissionResult,
    hasSubmitted,
    setSubmissionResultModalVisible,
    submit: submitRequest
  } = useServiceSubmission(measurementState, setMeasurementState, updateMonitoredAspectList, messages);

  // Use UI helpers hook
  const {
    refreshing,
    setRefreshing,
    resetModalVisible,
    setResetModalVisible,
    howToModalVisible,
    setHowToModalVisible,
    showFileBrowser,
    setShowFileBrowser,
    toastVisible,
    toastMessage,
    toastType,
    handleToastDismiss,
    getAreaOfInterestList
  } = useUIHelpers(messages);

  // Setup debounced update for monitored aspect list
  useEffect(() => {
    return setupDebouncedUpdate(getMonitoredAspectList, setMeasurementState);
  }, [getMonitoredAspectList, setupDebouncedUpdate]);

  // Only run once on mount; clean up on unmount
  useEffect(() => {
    setIsMounted(true);

    const timer = setInterval(() => {
      if (!isUpdatingRef.current) {
        isUpdatingRef.current = true;
        requestAnimationFrame(() => {
          try {
            updateMonitoredAspectList();
          } catch (error) {
            console.error('Error updating monitored aspect list:', error);
          } finally {
            setTimeout(() => { isUpdatingRef.current = false; }, 1000);
          }
        });
      }
    }, 3000);

    return () => {
      setIsMounted(false);
      clearInterval(timer);
    };
  }, [updateMonitoredAspectList, isUpdatingRef, setIsMounted]);

  // Define the manualRefreshAspects function separately
  const manualRefreshAspects = () => {
    updateMonitoredAspectList();
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    
    // Refresh active requests list
    updateMonitoredAspectList();
    
    // End refreshing after a short delay
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, [updateMonitoredAspectList, setRefreshing]);

  // Wrapper function to pass along messages
  const submit = () => {
    submitRequest(messages);
  };

  /**
   * Effect: MQTT Connection Management
   * Ensures broker connection when screen is focused
   */
  useFocusEffect(
    React.useCallback(() => {
      console.log('Describe screen focused - checking MQTT connection');
      MQTTClientService.connect();
    }, [])
  );
  
  /**
   * Modal Rendering Functions
   * Generate various modal interfaces
   */
  // Render submission result modal
  const renderSubmissionResultModal = () => {
    const isSuccess = submissionResult.success;

    return (
      <Modal
        visible={submissionResultModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSubmissionResultModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.resultModalContainer}>
            <View style={styles.resultModalHeader}>
              <Icon
                name={isSuccess ? 'check-circle' : 'alert-circle'}
                size={24}
                color="#fff"
              />
              <Text style={styles.resultModalTitle}>
                {isSuccess ? 'Success' : 'Error'}
              </Text>
            </View>

            <View style={styles.resultModalContent}>
              <Text style={styles.resultModalMessage}>
                {submissionResult.message}
              </Text>
              {!isSuccess && (
                <Text style={styles.resultModalSubtext}>
                  Please check your input and try again.
                </Text>
              )}
            </View>

            <View style={styles.resultModalFooter}>
              <TouchableOpacity
                style={styles.resultModalButton}
                onPress={() => setSubmissionResultModalVisible(false)}
              >
                <Text style={styles.resultModalButtonText}>OK</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    );
  };

  // Render how-to modal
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
              <Text style={styles.howToHeaderTitle}>How To Use Service Selection</Text>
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
                Configure and submit monitoring requests—choose a sensor and area, set thresholds or import definitions, and track active requests.
              </Text>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="cog" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Settings</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Tap the settings icon in the status bar to access app configuration. Adjust background monitoring, notification preferences, and threshold alert settings.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="thermometer" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Select Measurement Type</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Choose what you want to monitor (temperature, humidity, etc.) from the searchable dropdown  or the sensor list. Active sensors are highlighted with a green indicator.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="map-marker-radius" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Define Area of Interest</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Select the scope of your monitoring: per device (individual sensor), per room, per floor, or per building (entire facility).
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="gauge" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Set Threshold Value</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Enter a threshold value that will trigger alerts when exceeded. The unit of measurement will automatically update to match your selected sensor type.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="file-import" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Import from File (Optional)</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  For advanced users: Check the "Import from File" box to upload service definitions from OWL, WSDL, or XML files.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="send" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Submit Your Request</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  When all fields are properly configured, tap the "Submit Request" button to create your monitoring service.
                </Text>
              </View>

              <View style={styles.howToSectionCard}>
                <View style={styles.howToSectionHeader}>
                  <Icon name="eye" size={22} color={COLORS.blue} />
                  <Text style={styles.howToSectionTitle}>Active Service Requests</Text>
                </View>
                <Text style={styles.howToSectionText}>
                  Below the form, you'll see a list of all your active monitoring requests. To delete a request, tap the trash icon.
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
  
  /**
   * Main Render Method
   * Provides hierarchical layout of screen components
   */
  return (
    <SafeAreaView style={styles.container}>
      {/* Header Section */}
      <View style={styles.headerWrapper}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconContainer}>
                <Image source={require('../asset/image/describe.png')} style={styles.headerIcon} />
              </View>
              <Text style={styles.headerTitle}>{messages.describe || "Service Selection"}</Text>
            </View>
            <Text style={styles.headerSubtitle}>
              {messages.describePageDefinition || "Configure and monitor your service requests"}
            </Text>
          </View>
        </View>
      </View>

      {/* Main Content ScrollView */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[COLORS.blue]}
            progressViewOffset={20}
            tintColor={COLORS.blue}
          />
        }
      >
        {/* Status Card */}
        <View style={styles.statusCardContainer}>
          <View style={styles.statusCard}>
            <View style={styles.statusCardItem}>
              <View 
                style={[
                  styles.connectionStatusIndicator,
                  { backgroundColor: brokerState ? '#22c55e' : '#ef4444' }
                ]} 
              />
              <Text style={styles.connectionStatusText}>
                {brokerState ? 'Connected' : 'Disconnected'}
              </Text>
              
              {/* Add reconnect button when disconnected */}
              {!brokerState && (
                <TouchableOpacity 
                  style={styles.reconnectButton}
                  onPress={() => {
                    // Attempt to reconnect
                    MQTTClientService.connect();
                    ToastAndroid.show('Attempting to reconnect...', ToastAndroid.SHORT);
                  }}
                >
                  <Icon name="refresh" size={12} color="#fff" />
                </TouchableOpacity>
              )}
            </View>
            
            {/* Rest of the status card remains the same */}
            <View style={styles.statusDivider} />
            <View style={styles.statusCardItem}>
              <Icon name="devices" size={16} color={COLORS.blue} style={styles.deviceCountIcon} />
              <Text style={styles.deviceCountText}>
                Device Count: <Text style={styles.deviceCountNumber}>{getActualSensorCount()}</Text>
              </Text>
            </View>
            {pendingDeleteRequests.length > 0 && (
              <>
                <View style={styles.statusDivider} />
                <View style={styles.statusCardItem}>
                  <Icon name="sync-off" size={16} color={COLORS.blue} style={styles.deviceCountIcon} />
                  <Text style={styles.pendingDeleteText}>
                    Pending deletes: <Text style={styles.pendingDeleteNumber}>{pendingDeleteRequests.length}</Text>
                  </Text>
                </View>
              </>
            )}
            <View style={styles.statusDivider} />
            <TouchableOpacity
              style={[styles.statusCardItem, styles.settingsIconItem]}
              onPress={() => navigation.navigate("Settings")}
            >
              <Icon name="cog" size={16} color={COLORS.blue} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Form and Status Section */}
        <View style={styles.formWrapper}>
          <DescribeForm 
            measurementState={measurementState}
            setMeasurementState={setMeasurementState}
            sensorList={sensorList}
            sensorActiveCache={sensorActiveCache}
            isSensorActive={isSensorActive}
            messages={messages}
            onSubmit={submit}
            submissionInProgress={submissionInProgress}
          />

          {/* StatusAndAspects component */}
          <StatusAndAspects 
            requestList={requestList}
            brokerState={brokerState}
            observationList={observationList}
            messages={messages}
            onDeleteAspect={deleteAspect}
            onManualRefresh={manualRefreshAspects}
            styles={styles}
          />
        </View>
      </ScrollView>

      {/* Overlays and Modals */}
      {submissionInProgress && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingIndicator}>
              <Animated.View style={styles.loadingCircle} />
            </View>
            <Text style={styles.loadingText}>Submitting request...</Text>
          </View>
        </View>
      )}
      
      {renderSubmissionResultModal()}
      {renderHowToModal()}

      {/* Helper Components */}
      <ToastNotification
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={handleToastDismiss} />

      {/* Help Button */}
      <TouchableOpacity
        style={styles.fabHelpButton}
        onPress={() => setHowToModalVisible(true)}
      >
        <Icon name="help-circle-outline" size={24} color="#FFF" />
      </TouchableOpacity>

      {/* Bottom Navigation */}
      <View style={styles.bottomNavigationContainer}>
        <BottomNavigation 
          currentRoute="Describe"
          navigation={navigation}
        />
      </View>
    </SafeAreaView>
  );
}

/**
 * Redux Connection Configuration
 * Maps global state to component props
 */
const mapStateToProps = (state) => ({
  messages: selectMessages(state),
  requestList: selectRequestList(state),
  responseList: selectResponseList(state),
  deviceList: selectDeviceList(state),
  observationList: selectObservationList(state),
  brokerConnected: state.connection?.connected || false,
  reconnecting: state.connection?.reconnecting || false,
  pendingDeleteRequests: selectPendingDeleteRequests(state) || []
});

export default connect(mapStateToProps, {})(Describe);