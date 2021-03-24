/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
 * Main/Home page of the app UI
 */

import React from 'react';
import {View, Text, Image, TouchableOpacity, Modal, ScrollView, TextInput, ToastAndroid} from 'react-native';
import {connect} from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import Constants from "../constant/constants";
import * as Colors from "../constant/string/Colors";
import Feather from "react-native-vector-icons/Feather";
import MQTTClientService from "../service/MQTTClientService";
import {Tooltip} from "react-native-elements";

/**
 * This class includes UI and business logic of the Home screen
 */
class Home extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            settingsModalVisible: false,
            showAdvancedSettings: false,
            advancedSettingsText: this.props.messages.showAdvancedSettings,
            settings: {},
            brokerState: false
        };
    }

    componentDidMount() {
        // check every second if the app is connected to the broker
        this.brokerStateTimer = setTimeout(() => {
            this.checkBrokerState();
        }, 1000);
    }

    /**
     * Check if the mobile app connected to a broker or not
     */
    checkBrokerState() {
        this.setState({brokerState: MQTTClientService.mqtt && MQTTClientService.mqtt.isConnected()});
        this.brokerStateTimer = setTimeout(() => {
            this.checkBrokerState();
        }, 1000);
    }

    componentWillUnmount() {
        clearTimeout(this.brokerStateTimer);
    }

    /**
     * This method is triggered when user click on save settings button
     */
    setSettings() {
        this.setState({settingsModalVisible: false});

        // update constants
        Constants.updateConstants(this.state.settings);
        // reconnect to mqtt broker
        MQTTClientService.close();
        MQTTClientService.connect();
        ToastAndroid.showWithGravityAndOffset(this.props.messages.settingsSavedSuccessfully, ToastAndroid.LONG, ToastAndroid.TOP, 0, 0);
    }

    /**
     * close settings modal
     */
    cancelSettings() {
        this.setState({settingsModalVisible: false});
    }

    /**
     * render settings modal
     */
    settingsModal() {
        let settingsElements = this.props.constantsObject;
        return (
            <Modal
                animationType="slide"
                transparent={true}
                visible={this.state.settingsModalVisible}>
                <View style={styles.centeredView}>
                    <ScrollView style={styles.settingsModal}>
                        <View style={styles.settingsHeaderView}>
                            <Text style={styles.settingsHeaderText}>
                                {this.props.messages.settings}
                            </Text>
                        </View>
                        {
                            /* Create a row of key-value pairs for each of the constants */
                            Object.keys(settingsElements).map((key) => (
                                // First, show only broker settings unless user clicked on advanced settings
                                !key.includes("version") && (key.includes("BROKER") || this.state.showAdvancedSettings) ?
                                    <View key={key} style={styles.inputItem}>
                                        <Text style={styles.settingsKeyText}>
                                            {key.split("_").join(" ") + ": "}
                                        </Text>
                                        <TextInput style={styles.settingsInput}
                                                   secureTextEntry={key.includes("PASSWORD")}
                                                   defaultValue={settingsElements[key].toString()}
                                                   onChangeText={(text) => {
                                                       let newSettings = this.state.settings;
                                                       newSettings[key] = text;
                                                       this.setState({settings: newSettings});
                                                   }}/>
                                    </View> : <View key={key}/>
                            ))
                        }
                        {/* Advanced settings button */}
                        <View style={styles.advancedSettingsView}>
                            <TouchableOpacity onPress={() => {
                                if (this.state.showAdvancedSettings) {
                                    this.setState({advancedSettingsText: this.props.messages.showAdvancedSettings});
                                } else {
                                    this.setState({advancedSettingsText: this.props.messages.hideAdvancedSettings});
                                }
                                this.setState({showAdvancedSettings: !this.state.showAdvancedSettings});
                            }}>
                                <Text style={styles.advancedSettingsText}>
                                    {this.state.advancedSettingsText}
                                </Text>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.settingsButtonView}>
                            <TouchableOpacity style={styles.settingsButton} onPress={() => {
                                this.cancelSettings()
                            }}>
                                <Text style={styles.cancelButton}>
                                    {this.props.messages.cancel}
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.settingsButton} onPress={() => {
                                this.setSettings()
                            }}>
                                <Text style={styles.saveButton}>
                                    {this.props.messages.save}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </View>
            </Modal>
        );
    }

    render() {
        return (
            <View style={styles.container}>
                {this.settingsModal()}
                <View style={styles.topView}>
                    <View style={styles.brokerIcon}>
                        <Tooltip
                            skipAndroidStatusBar={true}
                            withOverlay={false}
                            backgroundColor={Colors.light_blue}
                            popover={
                                <Text style={styles.brokerStatusText}>
                                    {this.state.brokerState ? this.props.messages.connectedToBroker : this.props.messages.disconnectedToBroker}
                                </Text>}>
                            {this.state.brokerState ?
                                <Image source={require("../asset/image/check.png")} style={styles.brokerStatusIcon}/> :
                                <Image source={require("../asset/image/exclamation.png")}
                                       style={styles.brokerStatusIcon}/>
                            }
                        </Tooltip>
                    </View>
                    <View style={styles.fortissLogoView}>
                        <Image source={require('../asset/image/fortiss.png')}
                               style={styles.fortissLogo}/>
                    </View>
                </View>
                <View style={styles.appTitleShort}>
                    <Text style={styles.appTitleShortText}>
                        {this.props.messages.appTitleShort}
                    </Text>
                </View>
                <View style={styles.howtoUseApp}>
                    <Text style={styles.fullAppTitle}>
                        {this.props.messages.fullAppTitle}
                    </Text>
                </View>
                <View style={styles.navigations}>
                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Discover')}>
                            <Image source={require("../asset/image/discover.png")} style={styles.navigationIcon}/>
                        </TouchableOpacity>
                        <Text style={styles.navigationItemTitle}>
                            {this.props.messages.discover}
                        </Text>
                    </View>

                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Describe')}>
                            <Image source={require("../asset/image/describe.png")} style={styles.navigationIcon}/>
                        </TouchableOpacity>
                        <Text style={styles.navigationItemTitle}>
                            {this.props.messages.describe}
                        </Text>
                    </View>

                    <View style={styles.navigationItem}>
                        <TouchableOpacity onPress={() => this.props.navigation.navigate('Updates')}>
                            <Image source={require("../asset/image/graph.png")} style={styles.navigationIcon}/>
                        </TouchableOpacity>
                        <Text style={styles.navigationItemTitle}>
                            {this.props.messages.getUpdates}
                        </Text>
                    </View>
                </View>
                <View style={{flex: 1}}/>
                <TouchableOpacity style={styles.settingsIcon} onPress={() => {
                    this.setState({settingsModalVisible: true});
                }}>
                    <Feather name="settings" color={Colors.blue} size={40}/>
                </TouchableOpacity>
                <Text style={styles.versionText}>
                    {"Version: " + Constants.constants.version}
                </Text>
            </View>
        );
    }
}

// CSS styles
let styles = EStyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'column',
        backgroundColor: "#FFF",
        fontFamily: "museo-sans"
    },
    topView: {
        flexDirection: "row"
    },
    fortissLogoView: {
        flex: 1,
        alignItems: 'flex-end',
        justifyContent: 'center'
    },
    fortissLogo: {
        marginRight: "20rem",
        width: "100rem",
        height: "40rem",
        resizeMode: 'contain'
    },
    appTitleShort: {
        flex: 1.2,
        alignItems: 'center',
        justifyContent: 'center'
    },
    appTitleShortText: {
        fontSize: "40rem",
        textAlign: 'center',
        fontWeight: 'bold',
        color: Colors.blue,
        fontFamily: "Verdana"
    },
    fullAppTitle: {
        textAlign: 'center',
        fontSize: "25rem",
        fontWeight: "bold",
        color: Colors.blue,
        fontFamily: "MuseoSans"
    },
    navigations: {
        flex: 2,
        marginTop: "80rem",
        justifyContent: 'center',
        flexDirection: 'row'
    },
    navigationIcon: {
        width: "100rem",
        height: "100rem"
    },
    navigationItem: {
        marginVertical: "40rem",
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        flexWrap: 'wrap',
        flexShrink: 1,
        marginHorizontal: "15rem"
    },
    navigationItemTitle: {
        fontWeight: 'bold',
        fontSize: "16rem",
        marginTop: "10rem",
        color: Colors.blue
    },
    settingsIcon: {
        alignItems: "flex-end",
        marginRight: "20rem",
        marginBottom: "10rem"
    },
    settingsModal: {
        marginTop: "20rem",
        backgroundColor: "white",
        borderRadius: "10rem",
        borderColor: Colors.blue,
        borderWidth: "1rem",
        width: "350rem",
        height: "360rem",
        flexDirection: "column",
    },
    settingsButtonView: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginVertical: "20rem"
    },
    cancelButton: {
        backgroundColor: Colors.light_blue,
        borderColor: Colors.blue,
        borderWidth: "1rem",
        width: "100rem",
        textAlign: "center",
        marginHorizontal: "20rem",
        padding: "5rem",
        color: Colors.blue,
        borderRadius: "10rem"
    },
    saveButton: {
        backgroundColor: Colors.light_blue,
        borderColor: Colors.blue,
        borderWidth: "1rem",
        width: "100rem",
        textAlign: "center",
        marginHorizontal: "20rem",
        padding: "5rem",
        color: Colors.blue,
        borderRadius: "10rem",
    },
    centeredView: {
        justifyContent: "center",
        alignItems: "center"
    },
    settingsKeyText: {
        width: "130rem",
        fontSize: "12rem",
        color: Colors.blue
    },
    settingsInput: {
        fontSize: "12rem",
        borderBottomWidth: "1rem",
        width: "200rem",
        color: Colors.blue
    },
    inputItem: {
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "row"
    },
    advancedSettingsView: {
        justifyContent: "flex-end",
        alignItems: "flex-end",
        margin: "15rem"
    },
    advancedSettingsText: {
        color: Colors.blue,
        fontSize: "14rem"
    },
    settingsHeaderView: {
        alignItems: "center",
        marginVertical: "15rem"
    },
    settingsHeaderText: {
        fontSize: "20rem",
        textAlign: "center",
        color: Colors.blue
    },
    brokerIcon: {
        alignItems: "flex-start",
        margin: "25rem"
    },
    versionText: {
        fontSize: "10rem",
        marginHorizontal: "15rem",
        marginBottom: "15rem",
        color: Colors.blue
    },
    brokerStatusIcon: {
        width: "30rem",
        height: "30rem",
    },
    brokerStatusText: {
        fontSize: "12rem",
        color: Colors.blue
    }
})

// connect to react redux
const mapStateToProps = (state) => ({
    messages: state.language.messages,
    deviceList: state.device.deviceList,
    constantsObject: state.constants.constantsObject
});


const mapDispatchToProps = {}

export default connect(mapStateToProps, mapDispatchToProps)(Home);
