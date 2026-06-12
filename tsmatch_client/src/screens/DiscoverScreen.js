/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Discover screen for listing and filtering sensors, showing details, and navigating to service creation.
 */

import React from 'react';
import store from "../config/store";
import { View, Text, SafeAreaView, TextInput, FlatList, TouchableOpacity, Modal, Image, Animated, ToastAndroid, ScrollView, StyleSheet } from 'react-native';
import { connect } from 'react-redux';
import BottomNavigation from "../components/navigation/BottomNavigation";
import DeviceService from "../service/DeviceService";
import { bindActionCreators } from "redux";
import { addDevice, removeDevice } from "../action/device";
import COLORS from '../theme/colors';
import MQTTClientService from "../service/MQTTClientService";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";

/**
 * Discover Component
 * Main interface for discovering and interacting with available sensors
 * Provides search, filtering, and detailed view capabilities
 */
class Discover extends React.Component {
    /**
     * Initialises component state and binds methods
     * @param {Object} props - Component properties
     */
    constructor(props) {
        super(props);
        this.state = {
            deviceList: [],          // List of available devices
            searchValue: "",         // Current search query
            mounted: false,          // Component mount status
            deviceDetailModalVisible: false,  // Controls detail modal visibility
            thingName: null,         // Selected device thing name
            location: null,          // Selected device location
            unit: null,              // Selected device unit
            source: null,            // Selected device source
            brokerState: false,      // MQTT broker connection status
            refreshing: false,       // Pull-to-refresh status
            howToModalVisible: false // Help modal visibility
        };
    }

    /**
     * Monitors MQTT broker connection state
     * Updates state and schedules periodic checks
     */
    checkBrokerState() {
        this.setState({ brokerState: MQTTClientService.mqtt && MQTTClientService.mqtt.connected });
        this.brokerStateTimer = setTimeout(() => {
            this.checkBrokerState();
        }, 1000);
    }

    /**
     * Handles search text updates
     * Filters device list based on name or description matches
     * 
     * @param {Object} newSearchValue - Event object containing search text
     */
    updateSearchText = (newSearchValue) => {
        let text = newSearchValue.nativeEvent.text;
        this.setState({ searchValue: text });
        if (text === null || text === undefined || text === "") {
            this.setState({ deviceList: this.props.deviceList });
        } else {
            let newDeviceList = [];
            for (let i = 0; i < this.props.deviceList.length; i++) {
                if (this.props.deviceList[i].name.toLowerCase().includes(text.toLowerCase()) ||
                    this.props.deviceList[i].description.toLowerCase().includes(text.toLowerCase())) {
                    newDeviceList.push(this.props.deviceList[i]);
                }
            }
            this.setState({ deviceList: newDeviceList });
        }
    };

    /**
     * Lifecycle method for component initialisation
     * Sets up Redux subscription and broker state monitoring
     */
    componentDidMount() {
        this.setState({ deviceList: this.props.deviceList, mounted: true });
        // Subscribe to redux store changes
        this.unsubscribe = store.subscribe(() => {
            if (this.state.mounted === true) {
                this.setState({ deviceList: store.getState().device.deviceList });
            }
        });
        // Check every second if the app is connected to the broker
        this.brokerStateTimer = setTimeout(() => {
            this.checkBrokerState();
        }, 1000);
    }

    /**
     * Lifecycle method for cleanup
     * Removes Redux subscription and clears timers
     */
    componentWillUnmount() {
        // Unsubscribe from redux store subscription
        this.unsubscribe();
        clearTimeout(this.brokerStateTimer);
    }

    /**
     * Shows detailed information modal for selected device
     * @param {Object} device - Selected device object
     */
    showDeviceDetailModal(device) {
        this.setState({
            deviceDetailModalVisible: true,
            thing: device.thing,
            location: DeviceService.getLocationTextFromDeviceDefinition(device),
            unit: device.unit,
            source: device.source // novo: salva a fonte para exibição
        });
    }

    /**
     * Navigates to service configuration with selected device
     * Handles navigation errors gracefully
     * 
     * @param {Object} device - Selected device for configuration
     */
    selectDevice = (device) => {
      try {
        // Navigate to the Describe screen with parameters specifically structured for the measurement type field
        this.props.navigation.navigate("Describe", { 
          initialMeasurement: device.name,
          preSelectedDevice: device,
          device: device, // Make sure device is passed directly
          // Include any other needed parameters
        });
      } catch (err) {
        // Show a message if navigation fails
        ToastAndroid.show("Could not navigate to services screen", ToastAndroid.SHORT);
        console.warn("Navigation failed:", err);
      }
    };

    /**
     * Handles list refresh functionality
     * Updates device list with latest data
     */
    handleRefresh = () => {
        this.setState({ refreshing: true });
        MQTTClientService.rediscoverSensors();
        setTimeout(() => {
            this.setState({
                deviceList: this.props.deviceList,
                refreshing: false
            });
        }, 2000);
    };

    /**
     * Renders individual device list items
     * Includes device type icon, details, and action buttons
     * 
     * @param {Object} item - Device data to render
     * @returns {JSX.Element} Rendered device card
     */
    renderItem({ item }) {
        /**
         * Determines appropriate icon based on device type
         * @returns {string} Icon name from MaterialCommunityIcons
         */
        const getDeviceTypeIcon = () => {
            if (item.name.toLowerCase().includes('temperature')) {
                return "thermometer";
            } else if (item.name.toLowerCase().includes('humidity')) {
                return "water-percent";
            } else if (item.name.toLowerCase().includes('pressure')) {
                return "gauge";
            } else if (item.name.toLowerCase().includes('light')) {
                return "lightbulb";
            } else if (item.name.toLowerCase().includes('motion')) {
                return "motion-sensor";
            } else if (item.name.toLowerCase().includes('co2')) {
                return "factory";
            } else if (item.name.toLowerCase().includes('particulate') ||
                       item.name.toLowerCase().includes('dust') ||
                       item.name.toLowerCase().includes('pm')) {
                return "air-filter";
            } else if (item.name.toLowerCase().includes('sound') ||
                       item.name.toLowerCase().includes('noise') ||
                       item.name.toLowerCase().includes('audio')) {
                return "waveform";
            } else {
                return "devices";
            }
        };

        return (
            <Animated.View style={styles.deviceCard}>
                <TouchableOpacity 
                    style={styles.deviceCardMainContent}
                    onPress={() => this.showDeviceDetailModal(item)}
                    activeOpacity={0.7}
                >
                    <View style={styles.deviceCardIconContainer}>
                        <Icon name={getDeviceTypeIcon()} size={28} color={COLORS.blue} />
                    </View>
                    <View style={styles.deviceCardContent}>
                        <Text style={styles.deviceName}>{item.name}</Text>
                        <Text style={styles.deviceDescription}>{item.description}</Text>
                    </View>
                </TouchableOpacity>
                <View style={styles.deviceCardActions}>
                    <TouchableOpacity 
                        style={styles.deviceCardActionButton}
                        onPress={() => this.showDeviceDetailModal(item)}
                    >
                        <Icon name="information-outline" size={18} color={COLORS.blue} />
                        <Text style={styles.deviceCardActionText}>Details</Text>
                    </TouchableOpacity>
                    <View style={styles.deviceCardActionDivider} />
                    <TouchableOpacity 
                        style={styles.deviceCardActionButton}
                        onPress={() => this.selectDevice(item)}
                    >
                        <Icon name="check-circle-outline" size={18} color={COLORS.blue} />
                        <Text style={styles.deviceCardActionText}>Select</Text>
                    </TouchableOpacity>
                </View>
            </Animated.View>
        );
    }

    /**
     * Renders modal with detailed device information
     * Includes thing name, source, location, and unit details
     * 
     * @returns {JSX.Element} Device details modal
     */
    renderDeviceDetailsModal() {
        return (
            <Modal
                animationType="fade"
                transparent={true}
                visible={this.state.deviceDetailModalVisible}
                onRequestClose={() => this.setState({ deviceDetailModalVisible: false })}>
                <View style={styles.modalOverlay}>
                    <Animated.View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalHeaderTitle}>{this.props.messages.deviceDetails}</Text>
                            <TouchableOpacity
                                onPress={() => this.setState({ deviceDetailModalVisible: false })}
                                style={styles.modalCloseButton}
                            >
                                <Icon name="close" size={20} color="#fff" />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.modalContent}>
                            <View style={styles.modalInfoRow}>
                                <View style={styles.modalInfoIconContainer}>
                                    <Icon name="cube-outline" size={24} color={COLORS.blue} />
                                </View>
                                <View style={styles.modalInfoContent}>
                                    <Text style={styles.modalInfoLabel}>{this.props.messages.thing}</Text>
                                    <Text style={styles.modalInfoValue}>{this.state.thing}</Text>
                                </View>
                            </View>
                            {/* Nova linha para exibir a fonte */}
                            <View style={styles.modalInfoRow}>
                                <View style={styles.modalInfoIconContainer}>
                                    <Icon name="information-outline" size={24} color={COLORS.blue} />
                                </View>
                                <View style={styles.modalInfoContent}>
                                    <Text style={styles.modalInfoLabel}>Source</Text>
                                    <Text style={styles.modalInfoValue}>{this.state.source}</Text>
                                </View>
                            </View>
                            <View style={styles.modalInfoRow}>
                                <View style={styles.modalInfoIconContainer}>
                                    <Icon name="map-marker-outline" size={24} color={COLORS.blue} />
                                </View>
                                <View style={styles.modalInfoContent}>
                                    <Text style={styles.modalInfoLabel}>{this.props.messages.location}</Text>
                                    <Text style={styles.modalInfoValue}>{this.state.location}</Text>
                                </View>
                            </View>
                            <View style={styles.modalInfoRow}>
                                <View style={styles.modalInfoIconContainer}>
                                    <Icon name="ruler" size={24} color={COLORS.blue} />
                                </View>
                                <View style={styles.modalInfoContent}>
                                    <Text style={styles.modalInfoLabel}>{this.props.messages.unit}</Text>
                                    <Text style={styles.modalInfoValue}>{this.state.unit}</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                style={styles.modalActionButton}
                                onPress={() => this.setState({ deviceDetailModalVisible: false })}
                            >
                                <Text style={styles.modalActionButtonText}>{this.props.messages.close}</Text>
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                </View>
            </Modal>
        );
    }

    /**
     * Renders list header with search and status components
     * Includes connection status and device count
     * 
     * @returns {JSX.Element} List header component
     */
    renderListHeader = () => {
        return (
            <>
                <View style={styles.header}>
                    <View style={styles.headerContent}>
                        <View style={styles.headerTitleRow}>
                            <View style={styles.headerIconContainer}>
                                <Image source={require("../asset/image/discover.png")} style={styles.headerIcon} />
                            </View>
                            <Text style={styles.headerTitle}>{this.props.messages.discover}</Text>
                        </View>
                        <Text style={styles.headerSubtitle}>{this.props.messages.discoverPageHeader}</Text>
                    </View>
                </View>
                <View style={styles.searchContainer}>
                    <View style={styles.searchBarWrapper}>
                        <Icon name="magnify" size={20} color={COLORS.blue} style={styles.searchIcon} />
                        <TextInput
                            value={this.state.searchValue}
                            placeholder="Search"
                            placeholderTextColor={COLORS.blue + '80'}
                            onChange={this.updateSearchText}
                            style={styles.searchBar}
                            autoCorrect={false}
                            autoCapitalize="none"
                            clearTextOnFocus={true} 
                        />
                        {this.state.searchValue ? (
                            <TouchableOpacity
                                onPress={() => {
                                    this.setState({ searchValue: "" });
                                    this.setState({ deviceList: this.props.deviceList });
                                }}
                            >
                                <Icon name="close-circle" size={16} color={COLORS.blue} />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                    <View style={styles.statusCardContainer}>
                        <View style={styles.statusCard}>
                            <View style={styles.statusCardItem}>
                                <View style={[
                                    styles.connectionStatusIndicator,
                                    { backgroundColor: this.state.brokerState ? '#4ade80' : '#ef4444' }
                                ]} />
                                <Text style={styles.connectionStatusText}>
                                    {this.state.brokerState ? this.props.messages.connected : this.props.messages.disconnected}
                                </Text>
                            </View>
                            <View style={styles.statusDivider} />
                            <View style={styles.statusCardItem}>
                                <Icon name="devices" size={16} color={COLORS.blue} style={styles.deviceCountIcon} />
                                <Text style={styles.deviceCountText}>
                                    {this.props.messages.deviceCount}: <Text style={styles.deviceCountNumber}>{this.state.deviceList.length}</Text>
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>
                {this.state.deviceList.length === 0 && (
                    <View style={styles.emptyStateContainer}>
                        <Icon name="devices" size={48} color={COLORS.blue + '60'} />
                        <Text style={styles.emptyStateText}>No devices found</Text>
                        <Text style={styles.emptyStateSubText}>
                            {this.state.searchValue
                                ? "Try a different search term"
                                : "Check your connection to the broker"}
                        </Text>
                    </View>
                )}
            </>
        );
    };

    /**
     * Renders help modal with usage instructions
     * Includes sections for search, details, selection, and refresh
     * 
     * @returns {JSX.Element} Help modal component
     */
    renderHowToModal() {
        return (
            <Modal
                animationType="fade"
                transparent={true}
                visible={this.state.howToModalVisible}
                onRequestClose={() => this.setState({ howToModalVisible: false })}
            >
                <View style={styles.howToModalOverlay}>
                    <View style={styles.howToModalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.howToHeaderTitle}>How To Use Discover</Text>
                            <TouchableOpacity
                                onPress={() => this.setState({ howToModalVisible: false })}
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
                                The Discover screen allows you to browse and interact with available sensors in your environment.
                            </Text>
                            
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="magnify" size={22} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Search Sensors</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Use the search bar at the top to filter sensors by name or description. Clear the search by tapping the X icon when it appears.
                                </Text>
                            </View>
                            
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="information-outline" size={22} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>View Details</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Tap on any sensor card or the "Details" button to see more information about the sensor, including its thing name, source, location, and unit.
                                </Text>
                            </View>
                            
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="check-circle-outline" size={22} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Select a Sensor</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Press the "Select" button on any sensor card to use it for creating a new service request. This will take you to the Describe screen.
                                </Text>
                            </View>
                            
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="refresh" size={22} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Refresh Sensors</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Pull down on the sensor list to refresh and get the latest available sensors from the broker.
                                </Text>
                            </View>
                            
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="connection" size={22} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Connection Status</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    The status indicator at the top shows if you're connected to the MQTT broker. Green means connected, red means disconnected.
                                </Text>
                            </View>
                        </ScrollView>
                        
                        <TouchableOpacity
                            style={styles.howToModalActionButton}
                            onPress={() => this.setState({ howToModalVisible: false })}
                        >
                            <Text style={styles.howToModalButtonText}>Got It</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        );
    }

    /**
     * Main render method
     * Assembles complete screen with list, modals, and navigation
     * 
     * @returns {JSX.Element} Complete screen component
     */
    render() {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.content}>
                    <FlatList
                        style={styles.deviceList}
                        contentContainerStyle={[
                            styles.deviceListContent,
                            this.state.deviceList.length === 0 && { flex: 1 }
                        ]}
                        data={this.state.deviceList}
                        extraData={this.state.deviceList}
                        renderItem={(item) => this.renderItem(item)}
                        keyExtractor={item => `${item.objectId}-${item.source}`}
                        ListHeaderComponent={this.renderListHeader}
                        refreshing={this.state.refreshing}
                        onRefresh={this.handleRefresh}
                    />
                    {this.renderDeviceDetailsModal()}
                    {this.renderHowToModal()}
                </View>
                <TouchableOpacity
                    style={styles.fabHelpButton}
                    activeOpacity={0.8}
                    onPress={() => this.setState({ howToModalVisible: true })}
                >
                    <Icon name="help-circle-outline" size={24} color="#FFF" />
                </TouchableOpacity>
                <BottomNavigation navigation={this.props.navigation} />
            </SafeAreaView>
        );
    }
}

/**
 * Redux state mapping
 * Connects component to global state for messages and device list
 */
const mapStateToProps = (state) => ({
    messages: state.language.messages,
    deviceList: state.device.deviceList
});

/**
 * Redux action mapping
 * Provides device management actions to component
 */
const mapDispatchToProps = dispatch => (
    bindActionCreators({
        addDevice, removeDevice
    }, dispatch)
);

export default connect(mapStateToProps, mapDispatchToProps)(Discover);

/**
 * Component styles
 * Organised by functional sections:
 * - Container and layout
 * - Header and search
 * - Device cards and lists
 * - Modal components
 * - Status indicators
 * - Help interface
 */
let styles = StyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: '#f5f5f5' 
    },
    content: { 
        flex: 1 
    },
    header: { 
        backgroundColor: COLORS.blue,
        marginHorizontal: -16,
        paddingTop: 24,
        paddingBottom: 24,
        borderBottomLeftRadius: 24, 
        borderBottomRightRadius: 24, 
        shadowColor: "#000", 
        shadowOffset: { width: 0, height: 2 }, 
        shadowOpacity: 0.25, 
        shadowRadius: 8, 
        elevation: 5 
    },
    headerTitle: { 
        fontSize: 28, 
        fontWeight: '700', 
        color: '#ffffff', 
        textAlign: 'center',
        marginBottom: 2
    },
    headerSubtitle: { 
        fontSize: 16, 
        color: '#ffffff', 
        textAlign: 'center', 
        marginTop: 2 
    },
    searchContainer: {
        paddingTop: 16,
    },
    searchBarWrapper: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: COLORS.blue + '40',
        borderRadius: 8,
        paddingHorizontal: 12,
        height: 46,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchBar: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        color: COLORS.blue,
    },
    statusCardContainer: {
        marginTop: 12,
        marginBottom: 8,
    },
    statusCard: {
        flexDirection: 'row',
        backgroundColor: '#ffffff',
        borderRadius: 8,
        padding: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
        borderWidth: 1,
        borderColor: COLORS.blue + '20',
        height: 36,
        alignItems: 'center',
    },
    statusCardItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
    },
    statusDivider: {
        width: 1,
        height: '60%',
        backgroundColor: COLORS.blue + '30',
        alignSelf: 'center',
    },
    connectionStatusIndicator: {
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: 6,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.1)',
    },
    connectionStatusText: {
        fontSize: 13,
        color: COLORS.blue,
        fontWeight: '500',
    },
    deviceCountIcon: {
        marginRight: 6,
        fontSize: 14,
    },
    deviceCountText: {
        fontSize: 13,
        color: COLORS.blue,
    },
    deviceCountNumber: {
        fontWeight: 'bold',
    },
    deviceList: {
        flex: 1,
    },
    deviceListContent: {
        paddingHorizontal: 16,
        paddingBottom: 80,
    },
    deviceCard: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 3,
        elevation: 3,
        overflow: 'hidden',
    },
    deviceCardMainContent: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
    },
    deviceCardIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 8,
        backgroundColor: COLORS.light_blue,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    deviceCardContent: {
        flex: 1,
    },
    deviceName: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.blue,
        marginBottom: 2,
    },
    deviceDescription: {
        fontSize: 13,
        color: COLORS.blue + '90',
    },
    deviceCardActions: {
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: COLORS.blue + '20',
    },
    deviceCardActionButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 10,
    },
    deviceCardActionText: {
        marginLeft: 6,
        fontSize: 13,
        fontWeight: '500',
        color: COLORS.blue,
    },
    deviceCardActionDivider: {
        width: 1,
        alignSelf: 'stretch',
        backgroundColor: COLORS.blue + '20',
    },
    emptyStateContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    emptyStateText: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.blue,
        marginTop: 16,
    },
    emptyStateSubText: {
        fontSize: 14,
        color: COLORS.blue + '90',
        textAlign: 'center',
        marginTop: 8,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        width: '85%',
        borderRadius: 16,
        backgroundColor: '#ffffff',
        overflow: 'hidden',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 14,
        elevation: 24,
    },
    modalHeader: {
        backgroundColor: COLORS.blue,
        paddingVertical: 16,
        paddingHorizontal: 20,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    modalHeaderTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#ffffff',
        flex: 1,
        paddingRight: 10,
    },
    modalCloseButton: {
        padding: 4,
    },
    modalContent: {
        padding: 16,
    },
    modalInfoRow: {
        flexDirection: 'row',
        marginBottom: 16,
        alignItems: 'center',
    },
    modalInfoIconContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: COLORS.light_blue,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    modalInfoContent: {
        flex: 1,
    },
    modalInfoLabel: {
        fontSize: 12,
        color: COLORS.blue + '90',
    },
    modalInfoValue: {
        fontSize: 15,
        color: COLORS.blue,
        fontWeight: '500',
    },
    modalActionButton: {
        backgroundColor: COLORS.light_blue,
        borderRadius: 8,
        paddingVertical: 12,
        alignItems: 'center',
        marginTop: 8,
    },
    modalActionButtonText: {
        color: COLORS.blue,
        fontSize: 16,
        fontWeight: '600',
    },
    headerContent: {
        alignItems: 'center',
        position: 'relative',
        width: '100%',
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    headerIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#ffffff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    headerIcon: {
        width: 28,
        height: 28,
        resizeMode: 'contain',
    },
    helpButton: null,
    helpButtonInner: null,
    floatingHelpButton: null,
    howToHeaderTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#ffffff',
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
    howToModalActionButton: {
        backgroundColor: COLORS.blue,
        padding: 14,
        alignItems: 'center',
        marginHorizontal: 16,
        marginVertical: 16,
        borderRadius: 8,
    },
    howToModalButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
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
});
