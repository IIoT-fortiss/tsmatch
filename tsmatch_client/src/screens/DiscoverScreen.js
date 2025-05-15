/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author  Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor  Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 *
 * Description: Discover screen for listing and filtering sensors, showing details, and navigating to service creation.
 */

import React from 'react';
import store from "../config/store";
import { View, Text, SafeAreaView, TextInput, FlatList, TouchableOpacity, Modal, Image, Animated, ToastAndroid, ScrollView } from 'react-native';
import { connect } from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import BottomNavigation from "../components/navigation/BottomNavigation";
import DeviceService from "../service/DeviceService";
import { bindActionCreators } from "redux";
import { addDevice, removeDevice } from "../action/device";
import COLORS from '../theme/colors';
import MQTTClientService from "../service/MQTTClientService";
import Icon from "react-native-vector-icons/MaterialCommunityIcons";

class Discover extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            deviceList: [],
            searchValue: "",
            mounted: false,
            deviceDetailModalVisible: false,
            thingName: null,
            location: null,
            unit: null,
            source: null, // novo: armazena a fonte (ex: "tsmatchthing1" ou "tsmatchthing2")
            brokerState: false,
            refreshing: false,
            howToModalVisible: false, // state for how-to modal
        };
    }

    /**
     * Check if the mobile app is connected to the broker or not
     */
    checkBrokerState() {
        this.setState({ brokerState: MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected() });
        this.brokerStateTimer = setTimeout(() => {
            this.checkBrokerState();
        }, 1000);
    }

    /**
     * Triggered when the search text is changed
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

    componentWillUnmount() {
        // Unsubscribe from redux store subscription
        this.unsubscribe();
        clearTimeout(this.brokerStateTimer);
    }

    /**
     * Triggered when a sensor is clicked – now also stores its source in the state
     * @param device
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
     * Navigate to service selection with selected sensor
     * @param device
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
     * Handles pull-to-refresh functionality
     */
    handleRefresh = () => {
        this.setState({ refreshing: true });
        setTimeout(() => {
            this.setState({
                deviceList: this.props.deviceList,
                refreshing: false
            });
        }, 1000);
    };

    /**
     * Render a sensor item with icon, name, description and action buttons
     * @param item: sensor item
     * @returns {JSX.Element}
     */
    renderItem({ item }) {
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
     * Render the sensor detail modal, now including a row for the source (indicating a Raspberry Pi)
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
                            placeholder="Search"  // force placeholder text to "Search"
                            placeholderTextColor={COLORS.blue + '80'}
                            onChange={this.updateSearchText}
                            style={styles.searchBar}
                            autoCorrect={false}
                            autoCapitalize="none"
                            clearTextOnFocus={true}  // clear text when the input gains focus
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
                                <Icon name="close" size={24} color="#fff" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView
                            style={styles.howToModalContent}
                            contentContainerStyle={styles.howToModalContentContainer}
                            showsVerticalScrollIndicator={true}
                        >
                            <Text style={styles.howToDescription}>
                                The Discover screen allows you to view all available sensors in your environment.
                            </Text>
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="magnify" size={24} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Search Bar</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Use the search bar to filter sensors by name or description. Type any keyword to find specific sensors.
                                </Text>
                            </View>
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="devices" size={24} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Sensor List</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Tap on any sensor to view detailed information. The list shows all detected sensors in your environment.
                                </Text>
                            </View>
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="refresh" size={24} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Pull to Refresh</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    Pull down on the list to refresh and retrieve the latest sensor data.
                                </Text>
                            </View>
                            <View style={styles.howToSectionCard}>
                                <View style={styles.howToSectionHeader}>
                                    <Icon name="connection" size={24} color={COLORS.blue} />
                                    <Text style={styles.howToSectionTitle}>Connection Status</Text>
                                </View>
                                <Text style={styles.howToSectionText}>
                                    The connection status indicator shows if you're connected to the broker. Green means you're connected, red means you're disconnected.
                                </Text>
                            </View>
                        </ScrollView>
                        <View style={styles.howToModalFooter}>
                            <TouchableOpacity
                                style={styles.howToModalActionButton}
                                onPress={() => this.setState({ howToModalVisible: false })}
                            >
                                <Text style={styles.howToModalButtonText}>Got It</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        );
    }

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

const mapStateToProps = (state) => ({
    messages: state.language.messages,
    deviceList: state.device.deviceList
});

const mapDispatchToProps = dispatch => (
    bindActionCreators({
        addDevice, removeDevice
    }, dispatch)
);

export default connect(mapStateToProps, mapDispatchToProps)(Discover);

let styles = EStyleSheet.create({
    container: { 
        flex: 1, 
        backgroundColor: '#f5f5f5' 
    },
    content: { 
        flex: 1 
    },
    header: { 
        backgroundColor: COLORS.blue,
        marginHorizontal: -16, // Add negative margin to counteract the padding from FlatList's contentContainerStyle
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
        // Removed paddingHorizontal to maintain consistent padding with the rest of the content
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
        alignItems: 'center', // Garantir alinhamento vertical de todos os elementos
    },
    statusCardItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1, // Cada item ocupa exatamente metade do espaço
    },
    statusDivider: {
        width: 1,
        height: '60%',
        backgroundColor: COLORS.blue + '30',
        alignSelf: 'center', // Centraliza o divisor verticalmente
    },
    connectionStatusIndicator: {
        width: 8, // reduzido de 10 para 8
        height: 8, // reduzido de 10 para 8
        borderRadius: 4,
        marginRight: 6,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.1)',
    },
    connectionStatusText: {
        fontSize: 13, // reduzido de 14 para 13
        color: COLORS.blue,
        fontWeight: '500',
    },
    deviceCountIcon: {
        marginRight: 6,
        fontSize: 14, // reduzido o tamanho do ícone
    },
    deviceCountText: {
        fontSize: 13, // reduzido de 14 para 13
        color: COLORS.blue,
    },
    deviceCountNumber: {
        fontWeight: 'bold',
    },
    deviceList: {
        flex: 1,
    },
    deviceListContent: {
        paddingHorizontal: 16, // Add horizontal padding to match service selection screen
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
        fontWeight: '600',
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
        fontWeight: '700',
        color: '#ffffff',
    },
    howToModalContent: {
        flex: 1,
        maxHeight: 400,
    },
    howToModalContentContainer: {
        padding: 24,
        paddingBottom: 16,
    },
    howToDescription: {
        fontSize: 16,
        color: '#2C3E50',
        marginBottom: 22,
        lineHeight: 24,
        fontWeight: '400',
    },
    howToSectionCard: {
        backgroundColor: COLORS.light_blue,
        borderRadius: 12,
        padding: 20,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: COLORS.blue + '40',
    },
    howToSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    howToSectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.blue,
        marginLeft: 10,
    },
    howToSectionText: {
        fontSize: 15,
        color: '#2C3E50',
        lineHeight: 22,
        fontWeight: '400',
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
        maxHeight: '85%',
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
