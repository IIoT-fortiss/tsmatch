/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
 * This file contains UI and business logic of "Updates" page, which includes graphs of observations
 */

import React from 'react';
import {View, Text, ScrollView, SafeAreaView} from 'react-native';
import {connect} from 'react-redux';
import BottomNavigation from "../component/BottomNavigation";
import EStyleSheet from 'react-native-extended-stylesheet';
import {LineChart, Grid, YAxis} from 'react-native-svg-charts'
import store from "../config/store";
import _ from "underscore";
import AspectService from "../service/AspectService";
import ObservationService from "../service/ObservationService";
import * as Colors from '../constant/string/Colors';

/**
 * Creates graphs for observation results
 */
class Updates extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            observationList: [],
            selectedAspectList: [],
            isMounted: false
        };
    }

    componentDidMount() {
        // get observation list when the component is first mounted
        this.retrieveObservations();
        // subscribe to further observation changes
        this.unsubscribe = store.subscribe(() => {
            this.retrieveObservations();
        });
    }

    componentWillUnmount() {
        // unsubscribe from observation changes
        this.unsubscribe();
    }

    /**
     * Create a list of observations grouped by description/response and location
     */
    retrieveObservations() {
        // Group observations by responseId
        let groupedObservations = _.groupBy(this.props.observationList, function (observation) {
            return observation.responseId;
        });

        // group observations by location string
        _.forEach(groupedObservations, (value, key) => {
            groupedObservations[key] = _.groupBy(groupedObservations[key], function (observation) {
                return JSON.stringify(observation.location);
            });
        });

        // create lists of observations that are grouped by responseId, location
        let newObservationList = [];
        _.forEach(groupedObservations, (observationsByLocation, responseId) => {
            _.forEach(observationsByLocation, (observationList, location) => {
                // get most recent 10 observations
                let mostRecentObservations = _.sortBy(observationList, function (observation) {
                    return observation.timestamp;
                }).reverse().slice(0, 10);

                // sort them by timestamp
                let orderedObservations = _.sortBy(mostRecentObservations, function (observation) {
                    return observation.timestamp;
                });

                // extract observation values
                let observationValues = [];
                orderedObservations.map(observation => (
                    observationValues.push(observation.results)
                ));

                // create an object for the observation list that can be visualized
                let response = AspectService.findResponseById(observationList[0].responseId, this.props.responseList);
                if (response != null) {
                    console.log("Response: ", JSON.stringify(this.props.responseList));
                    let request = AspectService.findRequestById(Object.keys(response.grouping)[0], this.props.requestList);
                    let graphTitle = request.featureOfInterest + " - " + ObservationService.getLocationTextFromObservation(observationList[0]);
                    newObservationList.push({
                        "title": graphTitle,
                        "values": observationValues
                    });
                }
            });
        });

        this.setState({observationList: newObservationList});
    }

    render() {
        const contentInset = {top: 20, bottom: 20}
        let graphIndex = 0;

        // create a graph for each of the entry in observationList, which is grouped by location and responseId
        let renderList = this.state.observationList.map(observations => (
            <View key={graphIndex++}>
                <Text style={styles.graphTitle}>
                    {observations.title}
                </Text>
                <View key={observations.objectId} style={styles.graph}>
                    <YAxis
                        data={observations.values}
                        contentInset={contentInset}
                        svg={{
                            fill: Colors.blue,
                            fontSize: 12,
                        }}
                        numberOfTicks={10}
                        formatLabel={(value) => value}
                    />
                    <LineChart
                        style={styles.lineChart}
                        data={observations.values}
                        svg={{stroke: Colors.blue}}
                        contentInset={contentInset}
                    >
                        <Grid/>
                    </LineChart>
                </View>
            </View>
        ));

        return (
            <SafeAreaView style={styles.container}>
                <Text style={styles.updates}>
                    {this.props.messages.getUpdates}
                </Text>
                <Text style={styles.pageDescription}>
                    {this.props.messages.getUpdatesDefinition}
                </Text>
                <ScrollView>
                    {renderList}
                </ScrollView>
                <View style={{flex: 1}}/>
                <BottomNavigation navigation={this.props.navigation}/>
            </SafeAreaView>
        );
    }
}

// CSS style
let styles = EStyleSheet.create({
    container: {
        flex: 10,
        backgroundColor: "#FFF"
    },
    updates: {
        textAlign: 'center',
        margin: '10rem',
        fontSize: '40rem',
        fontWeight: 'bold',
        color: Colors.blue
    },
    pageDescription: {
        textAlign: 'center',
        fontSize: '16rem',
        marginHorizontal: '15rem',
        color: Colors.blue
    },
    graphTitle: {
        textAlign: 'center',
        marginTop: '10rem',
        fontSize: '15rem',
        fontWeight: 'bold',
        color: Colors.blue
    },
    graph: {
        flexDirection: "row",
        marginHorizontal: "15rem",
        height: "200rem",
        width: "340rem",
        padding: "10rem",
        marginTop: "10rem",
        backgroundColor: Colors.light_blue
    },
    lineChart: {
        flex: 1,
        marginLeft: "15rem"
    }
});

// connect to react redux
const mapStateToProps = (state) => ({
    messages: state.language.messages,
    observationList: state.observation.observationList,
    deviceList: state.device.deviceList,
    responseList: state.response.responseList,
    requestList: state.request.requestList
});

const mapDispatchToProps = {};

export default connect(mapStateToProps, mapDispatchToProps)(Updates);
