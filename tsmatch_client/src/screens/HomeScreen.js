/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @originalAuthor Erkan Karabulut – karabulut@fortiss.org
 * @version 4.0
 * Description: Main/Home screen of the TSMatchApp – redesigned for dynamic environment selection,
 * custom broker configuration, and improved user guidance.
 */

import React from 'react';
import { View, Text, Image, TouchableOpacity, Modal, TextInput, Linking, SafeAreaView, ScrollView, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { connect } from 'react-redux';
import Constants from "../constant/constants";
import COLORS from '../theme/colors';
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import MQTTClientService from "../service/MQTTClientService";
import notifee, { AndroidImportance } from '@notifee/react-native';

console.log('Constants:', Constants);
console.log('switchToIIoTLab:', Constants.switchToIIoTLab);

/**
 * Home Screen Component
 * Provides environment selection and broker configuration interface
 * Features:
 * - Environment switching (IIoT Lab/Custom)
 * - Broker settings management
 * - Help documentation access
 * - Persistent configuration storage
 */
class Home extends React.Component {
    /**
     * Initialises component state and broker settings
     * @param {Object} props - Component properties
     */
    constructor(props) {
        super(props);
        this.state = {
            settingsModalVisible: false,
            settings: {
                BROKER_URL: '',
                BROKER_PORT: '',
                BROKER_USERNAME: '',
                BROKER_PASSWORD: ''
            },
            selectedBroker: null,
            howToModalVisible: false,
            logoPressed: false
        };
    }

    /**
     * Initialises notification channel on component mount
     * Required for Android notifications
     */
    async componentDidMount() {
        await notifee.createChannel({
            id: 'default',
            name: 'Default Channel',
            importance: AndroidImportance.HIGH,
        });

        // Auto-restore the last selected environment so MQTT connects on cold start
        try {
            const lastEnv = await AsyncStorage.getItem('lastSelectedEnvironment');
            if (lastEnv) {
                const stored = await AsyncStorage.getItem('brokerSettings_' + lastEnv);
                if (stored) {
                    Constants.updateConstants(JSON.parse(stored));
                } else if (lastEnv === 'IIoTLab') {
                    Constants.switchToIIoTLab();
                }
                MQTTClientService.connect();
            }
        } catch (e) {
            console.log('Auto-connect on startup failed:', e);
        }
    }

    /**
     * Updates broker settings when constants change
     * Ensures synchronisation between Redux and local state
     * 
     * @param {Object} prevProps - Previous component properties
     */
    componentDidUpdate(prevProps) {
        if (prevProps.constantsObject !== this.props.constantsObject) {
            const filteredSettings = {
                BROKER_URL: this.props.constantsObject.BROKER_URL || '',
                BROKER_PORT: this.props.constantsObject.BROKER_PORT || '',
                BROKER_USERNAME: this.props.constantsObject.BROKER_USERNAME || '',
                BROKER_PASSWORD: this.props.constantsObject.BROKER_PASSWORD || ''
            };
            this.setState({ settings: filteredSettings });
        }
    }

    /**
     * Opens settings modal for broker configuration
     * Loads stored settings for the selected environment
     * 
     * @param {string} brokerType - Type of broker environment ('IIoTLab' or 'CustomEnvironment')
     */
    openSettingsModal = async (brokerType) => {
        try {
            const loaded = await AsyncStorage.getItem('brokerSettings_' + brokerType);
            const parsed = loaded ? JSON.parse(loaded) : {};
            const filteredSettings = {
                BROKER_URL: parsed.BROKER_URL || '',
                BROKER_PORT: parsed.BROKER_PORT || '',
                BROKER_USERNAME: parsed.BROKER_USERNAME || '',
                BROKER_PASSWORD: parsed.BROKER_PASSWORD || ''
            };
            this.setState({ selectedBroker: brokerType, settings: filteredSettings, settingsModalVisible: true });
        } catch (error) {
            console.log("Error loading settings:", error);
        }
    };

    /**
     * Saves broker settings and updates connections
     * Handles:
     * - AsyncStorage persistence
     * - Constants update
     * - MQTT reconnection
     * - Success notification
     */
    async setSettings() {
        const { selectedBroker, settings } = this.state;
        try {
            await AsyncStorage.setItem('brokerSettings_' + selectedBroker, JSON.stringify(settings));
            console.log("Settings saved to AsyncStorage:", settings);

            // Update the in-memory constants with the user-entered settings.
            Constants.updateConstants(settings);

            MQTTClientService.close();
            MQTTClientService.connect();

            await notifee.displayNotification({
                title: 'Broker Settings',
                body: this.props.messages.settingsSavedSuccessfully,
                android: { channelId: 'default', smallIcon: 'ic_launcher' },
            });
        } catch (error) {
            console.log("Error saving settings:", error);
        } finally {
            this.setState({ settingsModalVisible: false });
        }
    }

    /**
     * Closes the settings modal without saving
     */
    cancelSettings() {
        this.setState({ settingsModalVisible: false });
    }

    /**
     * Renders broker settings modal
     * Provides interface for configuring:
     * - Broker URL
     * - Port
     * - Authentication credentials
     * 
     * @returns {JSX.Element} Settings modal component
     */
    settingsModal() {
        const { settings } = this.state;
        const allowedKeys = ["BROKER_URL", "BROKER_PORT", "BROKER_USERNAME", "BROKER_PASSWORD"];

        return (
            <Modal 
                animationType="fade" 
                transparent={true} 
                visible={this.state.settingsModalVisible}
                onRequestClose={() => this.cancelSettings()}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.compactModalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalHeaderTitleBold}>Broker Settings</Text>
                            <TouchableOpacity 
                                onPress={() => this.cancelSettings()}
                                style={styles.modalCloseButton}
                            >
                                <Icon name="close" size={20} color="#fff" />
                            </TouchableOpacity>
                        </View>
                        
                        <View style={styles.compactModalContent}>
                            {allowedKeys.map((key) => (
                                <View key={key} style={styles.inputRow}>
                                    <Text style={styles.inputLabel}>{key.split("_").join(" ")}:</Text>
                                    <TextInput
                                        style={styles.settingsInput}
                                        secureTextEntry={key.includes("PASSWORD")}
                                        placeholder={`Enter ${key.toLowerCase().replace(/_/g, ' ')}`}
                                        placeholderTextColor="#aaa"
                                        value={settings[key]}
                                        keyboardType={key === "BROKER_PORT" ? "numeric" : "default"}
                                        onChangeText={(text) => {
                                            const newSettings = { ...settings };
                                            newSettings[key] = key === "BROKER_PORT" ? text.replace(/[^0-9]/g, '') : text;
                                            this.setState({ settings: newSettings });
                                        }}
                                    />
                                </View>
                            ))}
                        </View>
                        
                        <View style={styles.settingsModalFooter}>
                            <TouchableOpacity 
                                style={styles.cancelButton} 
                                onPress={() => this.cancelSettings()}
                            >
                                <Text style={styles.cancelButtonText}>{this.props.messages.cancel}</Text>
                            </TouchableOpacity>
                            
                            <TouchableOpacity 
                                style={styles.saveButton} 
                                onPress={() => this.setSettings()}
                            >
                                <Text style={styles.saveButtonText}>{this.props.messages.save}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        );
    }

    /**
     * Renders help documentation modal
     * Displays:
     * - Environment descriptions
     * - Feature explanations
     * - External documentation links
     * 
     * @returns {JSX.Element} Help modal component
     */
    howtoModal() {
        return (
            <Modal animationType="fade" transparent={true} visible={this.state.howToModalVisible}>
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.howToHeaderTitle}>How To?</Text>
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
                                A short description of each page is given below. For a longer explanation, refer to the fortiss IIoT Lab TSMatch{' '}
                                <Text 
                                    style={styles.documentationLink} 
                                    onPress={() => Linking.openURL("https://git.fortiss.org/iiot_external/tsmatch/-/tree/master/Documentation")}
                                >
                                    documentation
                                </Text>.
                            </Text>
                            
                            {[
                                { 
                                    title: "Home", 
                                    text: "Choose an environment to connect: either \"fortiss IIoT Lab\" or \"Custom Environment\".",
                                    icon: require("../asset/image/home.png")
                                },
                                { 
                                    title: "Discover", 
                                    text: "Displays a list of active sensors in the environment.",
                                    icon: require("../asset/image/discover.png")
                                },
                                { 
                                    title: "Service Selection", 
                                    text: "Create and configure IoT monitoring services by selecting sensor types, setting thresholds, and defining monitoring areas. This allows you to collect and process specific sensor data based on your requirements.",
                                    icon: require("../asset/image/describe.png")
                                },
                                { 
                                    title: "Monitor", 
                                    text: "Access visualizations of the aggregated sensor data based on your request.",
                                    icon: require("../asset/image/graph.png")
                                }
                            ].map((section, index, array) => (
                                <View 
                                    key={index} 
                                    style={[
                                        styles.howToSectionCard,
                                        index === array.length - 1 ? { marginBottom: 0 } : null
                                    ]}
                                >
                                    <View style={styles.howToSectionHeader}>
                                        <View style={styles.howToSectionIconContainer}>
                                            <Image source={section.icon} style={styles.howToSectionIcon} />
                                        </View>
                                        <Text style={styles.howToSectionTitle}>{section.title}</Text>
                                    </View>
                                    <Text style={styles.howToSectionText}>{section.text}</Text>
                                </View>
                            ))}
                            
                            <View style={{height: 12}} />
                        </ScrollView>
                        
                        <View style={styles.howToModalFooter}>
                            <TouchableOpacity 
                                style={styles.howToModalActionButton}
                                onPress={() => this.setState({ howToModalVisible: false })}
                            >
                                <Text style={styles.howToModalButtonText}>{this.props.messages.close}</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        );
    }

    /**
     * Main render method
     * Assembles screen interface including:
     * - Environment selection
     * - Broker configuration
     * - Help access
     * - Version display
     * 
     * @returns {JSX.Element} Complete screen component
     */
    render() {
        return (
            <SafeAreaView style={styles.container}>
                {this.howtoModal()}
                {this.settingsModal()}
                
                <View style={styles.heroHeader}>
                    <View style={styles.headerGradient}/>
                    <View style={styles.headerContent}>
                        <View style={styles.headerTitleRow}>
                            <View style={styles.headerIconContainer}>
                                <Image source={require("../asset/image/home.png")} style={styles.headerIcon} />
                            </View>
                            <Text style={styles.heroTitle}>{this.props.messages.appTitleShort}</Text>
                        </View>
                        <Text style={styles.heroSubtitle}>{this.props.messages.fullAppTitle}</Text>
                    </View>
                    
                    <TouchableOpacity 
                        style={styles.helpButtonHero} 
                        onPress={() => this.setState({ howToModalVisible: true })}
                    >
                        <Icon name="help-circle-outline" size={24} color="#FFFFFF" />
                    </TouchableOpacity>
                </View>
                
                <TouchableOpacity 
                    style={[
                        styles.logoContainer, 
                        this.state.logoPressed && styles.logoContainerPressed
                    ]}
                    onPressIn={() => this.setState({ logoPressed: true })}
                    onPressOut={() => this.setState({ logoPressed: false })}
                    onPress={() => Linking.openURL("https://www.fortiss.org")}
                    activeOpacity={1.0}
                >
                    <View style={styles.fortissLogoWrapper}>
                        <Image source={require('../asset/image/fortiss.png')} style={styles.fortissLogo} />
                    </View>
                </TouchableOpacity>
                
                <View style={styles.cardContainer}>
                    <Text style={styles.sectionTitle}>Select Environment</Text>
                    
                    <View style={styles.card}>
                        <TouchableOpacity 
                            style={styles.environmentOption}
                            onPress={async () => {
                                try {
                                    // First, close any existing connection
                                    MQTTClientService.close();
                                    
                                    // Load settings or use default IIoTLab settings
                                    const storedLabSettings = await AsyncStorage.getItem('brokerSettings_IIoTLab');
                                    if (storedLabSettings) {
                                        Constants.updateConstants(JSON.parse(storedLabSettings));
                                    } else {
                                        Constants.switchToIIoTLab();
                                    }
                                    
                                    // Save as last used environment
                                    await AsyncStorage.setItem('lastSelectedEnvironment', 'IIoTLab');
                                    
                                    // Initialize connection
                                    MQTTClientService.connect();
                                    
                                    // Add a small delay to ensure connection is properly initialized
                                    setTimeout(() => {
                                        this.props.navigation.navigate('Discover');
                                    }, 100);
                                } catch (error) {
                                    console.error("Navigation error:", error);
                                    // Navigate anyway even if there's an error
                                    this.props.navigation.navigate('Discover');
                                }
                            }}
                        >
                            <View style={styles.environmentIconContainer}>
                                <Image 
                                    source={require("../asset/image/Lab-Flask.png")} 
                                    style={styles.environmentIcon} 
                                />
                            </View>
                            <View style={styles.environmentContent}>
                                <Text style={styles.environmentTitle}>{this.props.messages.iiotLab}</Text>
                                <Text style={styles.environmentDescription}>Connect to fortiss IIoT Lab environment</Text>
                            </View>
                            <TouchableOpacity 
                                style={styles.settingsButton}
                                onPress={() => this.openSettingsModal('IIoTLab')}
                            >
                                <Icon name="cog" size={24} color={COLORS.blue} />
                            </TouchableOpacity>
                        </TouchableOpacity>

                        <View style={styles.divider} />
                        
                        <TouchableOpacity 
                            style={styles.environmentOption}
                            onPress={async () => {
                                try {
                                    // First, close any existing connection
                                    MQTTClientService.close();
                                    
                                    // Load custom environment settings
                                    const storedCustomSettings = await AsyncStorage.getItem('brokerSettings_CustomEnvironment');
                                    if (storedCustomSettings) {
                                        Constants.updateConstants(JSON.parse(storedCustomSettings));
                                    }
                                    
                                    // Save as last used environment
                                    await AsyncStorage.setItem('lastSelectedEnvironment', 'CustomEnvironment');
                                    
                                    // Initialize connection
                                    MQTTClientService.connect();
                                    
                                    // Add a small delay to ensure connection is properly initialized
                                    setTimeout(() => {
                                        this.props.navigation.navigate('Discover');
                                    }, 100);
                                } catch (error) {
                                    console.error("Navigation error:", error);
                                    // Navigate anyway even if there's an error
                                    this.props.navigation.navigate('Discover');
                                }
                            }}
                        >
                            <View style={styles.environmentIconContainer}>
                                <Icon name="file-document-outline" size={32} color={COLORS.blue} />
                            </View>
                            <View style={styles.environmentContent}>
                                <Text style={styles.environmentTitle}>{this.props.messages.useFromSettings}</Text>
                                <Text style={styles.environmentDescription}>Connect to a custom broker environment</Text>
                            </View>
                            <TouchableOpacity 
                                style={styles.settingsButton}
                                onPress={() => this.openSettingsModal('CustomEnvironment')}
                            >
                                <Icon name="cog" size={24} color={COLORS.blue} />
                            </TouchableOpacity>
                        </TouchableOpacity>
                    </View>
                </View>
                
                <View style={styles.footer}>
                    <Text style={styles.versionText}>Version: {Constants.constants.version}</Text>
                </View>
            </SafeAreaView>
        );
    }
}

/**
 * Component styles
 * Organised by functional sections:
 * - Layout containers
 * - Header elements
 * - Environment cards
 * - Modal components
 * - Interactive elements
 * - Typography variants
 */
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    
    heroHeader: {
        position: 'relative',
        height: 200,
        backgroundColor: COLORS.blue,
        borderBottomLeftRadius: 35,
        borderBottomRightRadius: 35,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.3,
        shadowRadius: 12,
        elevation: 10,
        overflow: 'hidden',
    },
    headerGradient: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: COLORS.blue,
        borderBottomWidth: 200,
        borderBottomColor: 'rgba(0,0,0,0.15)',
        opacity: 0.8,
        transform: [{ skewY: '-10deg' }, { translateY: -30 }]
    },
    headerContent: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 32,
        paddingBottom: 24,
    },
    heroTitle: {
        fontSize: 38,
        fontWeight: '800',
        color: '#FFFFFF',
        textAlign: 'center',
        marginBottom: 10,
        letterSpacing: 1,
        textShadowColor: 'rgba(0,0,0,0.15)',
        textShadowOffset: {width: 0, height: 2},
        textShadowRadius: 4,
    },
    heroSubtitle: {
        fontSize: 16,
        fontWeight: '500',
        color: '#FFFFFF',
        textAlign: 'center',
        opacity: 0.9,
        maxWidth: '90%',
    },
    helpButtonHero: {
        position: 'absolute',
        top: 20,
        right: 20,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.3)',
    },
    logoContainer: {
        alignItems: 'center',
        marginTop: -36,
        marginBottom: 24,
    },
    logoContainerPressed: {
        transform: [{ scale: 0.95 }],
    },
    fortissLogoWrapper: {
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        padding: 12,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 6,
    },
    fortissLogo: {
        width: 180,
        height: 60,
        resizeMode: 'contain',
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: COLORS.blue,
        marginBottom: 12,
        paddingHorizontal: 16,
    },
    cardContainer: {
        flex: 1,
        paddingHorizontal: 16,
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 12,
        padding: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 3,
        elevation: 3,
    },
    environmentOption: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
    },
    environmentIconContainer: {
        width: 48,
        height: 48,
        borderRadius: 8,
        backgroundColor: COLORS.light_blue,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    environmentIcon: {
        width: 28,
        height: 28,
        resizeMode: 'contain',
    },
    environmentContent: {
        flex: 1,
    },
    environmentTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: COLORS.blue,
        marginBottom: 2,
    },
    environmentDescription: {
        fontSize: 14,
        color: COLORS.blue + 'D0',
        fontWeight: '400',
    },
    settingsButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
    },
    divider: {
        height: 1,
        backgroundColor: COLORS.blue + '20',
        marginVertical: 8,
    },
    footer: {
        padding: 16,
        alignItems: 'flex-start',
    },
    versionText: {
        fontSize: 12,
        color: COLORS.blue + '80',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 16,
    },
    modalContainer: {
        width: '95%',
        height: '85%',
        maxHeight: 700,
        backgroundColor: '#ffffff',
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 14,
        elevation: 24,
        flexDirection: 'column',
    },
    compactModalContainer: {
        width: '90%',
        backgroundColor: '#ffffff',
        borderRadius: 16,
        overflow: 'hidden',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.3,
        shadowRadius: 14,
        elevation: 24,
    },
    settingsModalContainer: {
        paddingBottom: 16,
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
    },
    modalHeaderTitleBold: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#ffffff',
    },
    modalCloseButton: {
        padding: 8,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    modalContent: {
        flex: 1,
        padding: 20,
        paddingBottom: 10,
    },
    compactModalContent: {
        padding: 20,
    },
    settingsModalFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: COLORS.blue + '20',
    },
    modalFooter: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: COLORS.blue + '20',
    },
    modalActionButton: {
        backgroundColor: COLORS.blue,
        borderRadius: 8,
        paddingVertical: 12,
        alignItems: 'center',
        width: '100%',
    },
    
    inputRow: {
        marginBottom: 16,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: COLORS.blue,
        marginBottom: 8,
    },
    settingsInput: {
        backgroundColor: '#f8f9fa',
        borderWidth: 1,
        borderColor: COLORS.blue + '30',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
        color: COLORS.blue,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
        marginBottom: 0,
    },
    button: {
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 16,
        backgroundColor: COLORS.blue,
    },
    buttonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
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
    saveButton: {
        backgroundColor: COLORS.blue,
        flex: 1,
        marginLeft: 8,
        paddingVertical: 12,
        alignItems: 'center',
        borderRadius: 8,
    },
    saveButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    howToHeaderTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#ffffff',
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
        marginBottom: 10,
    },
    howToSectionIconContainer: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#ffffff',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
        borderWidth: 1,
        borderColor: COLORS.blue + '30',
    },
    howToSectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: COLORS.blue,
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
    documentationLink: {
        color: '#0066CC',
        textDecorationLine: 'underline',
        fontWeight: '600',
        textShadowRadius: 0,
        textShadowOffset: { height: 0, width: 0 },
    },
    howToSectionIcon: {
        width: 20,
        height: 20,
        resizeMode: 'contain',
    },
    headerTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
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
});

/**
 * Redux connection configuration
 * Maps language messages and constants from global state
 */
const mapStateToProps = (state) => ({
    messages: state.language.messages,
    constantsObject: state.constants.constantsObject
});

export default connect(mapStateToProps, {})(Home);
