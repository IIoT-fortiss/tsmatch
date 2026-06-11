/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Result screen for sensor monitoring service requests, displaying matched and unmatched results.
 */

import React from 'react';
import {
    View,
    Text,
    SafeAreaView,
    TouchableOpacity,
    FlatList
} from 'react-native';
import {connect} from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import BottomNavigation from "../components/navigation/BottomNavigation";
import COLORS from '../theme/colors';

/**
 * AspectInsertResult Component
 * Displays the results of sensor monitoring service requests
 * Shows successful matches and non-matched locations
 * Provides navigation back to request creation
 */
class AspectInsertResult extends React.Component {
    /**
     * Initialise component state
     * Reserved for future state management needs
     */
    constructor(props) {
        super(props);
        this.state = {};
    }

    render() {
        // Extract results from navigation parameters
        const params = this.props.route.params;

        /**
         * Process and format result data for display
         * Creates hierarchical view of monitoring results
         */
        let responseView = [];
        let incrementalResultKey = 1;

        if (params.resultList) {
            for (let result of params.resultList) {
                // Arrays to hold formatted monitoring results
                let monitoredAspect = [];
                let nonMatchedLocation = [];

                /**
                 * Process successful monitoring results
                 * Creates indented hierarchy for clear visual representation
                 */
                if (result.aspectInsertResult) {
                    // Add monitoring status and function
                    monitoredAspect.push(result.type + " " + this.props.messages.isMonitored);
                    monitoredAspect.push("\t" + result.function);
                    
                    // Add sensor details with double indentation
                    for (let sensor in result.sensors) {
                        monitoredAspect.push("\t\t" + result.sensors[sensor]);
                    }
                } else {
                    // Handle unsuccessful monitoring cases
                    monitoredAspect.push(result.type + " " + this.props.messages.isNotMonitored);
                    monitoredAspect.push("\t" + result.error);
                }

                /**
                 * Process non-matched locations
                 * Creates formatted list of locations where monitoring couldn't be established
                 */
                if (result.nonMatchedLocations && result.nonMatchedLocations.length > 0) {
                    nonMatchedLocation.push(this.props.messages.nonMatchedLocations);
                    result.nonMatchedLocations.forEach(location => {
                        let locationText = "\t" + location.building.name + ": " + 
                                         location.building.address + ", Floor: " +
                                         location.floor + ", Room: " + location.room;
                        nonMatchedLocation.push(locationText);
                    });
                }

                // Create result view component with both monitoring results and non-matched locations
                responseView.push(
                    <View key={incrementalResultKey}>
                        {/* Result status header */}
                        <Text style={styles.successfulAspectMonitoring}>
                            {result.aspectInsertResult 
                                ? this.props.messages.successfulAspectMonitoring 
                                : this.props.messages.unSuccessfulAspectMonitoring}
                        </Text>

                        {/* Monitored aspects list */}
                        <FlatList 
                            data={monitoredAspect}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({item, index}) => (
                                <View style={styles.listView}>
                                    <Text style={index === 0 ? styles.listHeader : styles.listContent}>
                                        {item}
                                    </Text>
                                </View>
                            )}
                        />

                        {/* Non-matched locations list */}
                        <FlatList 
                            data={nonMatchedLocation}
                            keyExtractor={(item, index) => index.toString()}
                            renderItem={({item, index}) => (
                                <View style={styles.listView}>
                                    <Text style={index === 0 ? styles.listHeader : styles.listContent}>
                                        {item}
                                    </Text>
                                </View>
                            )}
                        />
                    </View>
                );

                incrementalResultKey++;
            }
        }

        return (
            <SafeAreaView style={styles.container}>
                {/* Screen title */}
                <Text style={styles.describe}>
                    {this.props.messages.describe}
                </Text>

                {/* Results container */}
                <View style={styles.resultsView}>
                    {responseView}
                </View>

                {/* Navigation button */}
                <TouchableOpacity 
                    style={styles.tryAgainButton}
                    onPress={() => this.props.navigation.navigate('Describe')}
                >
                    <Text style={styles.tryAgainButtonText}>
                        {this.props.messages.ok}
                    </Text>
                </TouchableOpacity>

                {/* Spacer for bottom navigation */}
                <View style={{flex: 7}}/>
                
                {/* Bottom navigation component */}
                <BottomNavigation navigation={this.props.navigation}/>
            </SafeAreaView>
        );
    }
}

/**
 * Component styles
 * Organised by screen sections:
 * - Container and layout
 * - Typography and text styles
 * - List styling
 * - Button appearance
 */
let styles = EStyleSheet.create({
    container: {
        flex: 10,
        backgroundColor: "#FFF"
    },
    describe: {
        textAlign: 'center',
        margin: '10rem',
        fontSize: '40rem',
        fontWeight: 'bold',
        color: COLORS.blue
    },
    resultsView: {
        marginTop: "10rem"
    },
    successfulAspectMonitoring: {
        flex: 0.5,
        marginLeft: "15rem",
        fontWeight: 'bold',
        fontSize: '16rem',
        textAlign: "center",
        marginBottom: "20rem",
        color: COLORS.blue
    },
    listHeader: {
        color: "white",
        backgroundColor: COLORS.blue
    },
    listContent: {
        fontSize: "12rem",
        color: COLORS.blue
    },
    listView: {
        marginHorizontal: "15rem",
        borderWidth: "1rem",
        borderColor: COLORS.blue,
        backgroundColor: COLORS.light_blue,
        color: COLORS.blue
    },
    tryAgainButton: {
        borderWidth: "1rem",
        borderRadius: "5rem",
        borderColor: COLORS.blue,
        backgroundColor: COLORS.light_blue,
        width: "80rem",
        height: "30rem",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-end",
        marginRight: "15rem",
        marginTop: "30rem"
    },
    tryAgainButtonText: {
        color: COLORS.blue,
        fontSize: "12rem"
    }
});

/**
 * Redux connection configuration
 * Maps language messages from global state
 */
const mapStateToProps = (state) => ({
    messages: state.language.messages,
});

const mapDispatchToProps = {};

export default connect(mapStateToProps, mapDispatchToProps)(AspectInsertResult);
