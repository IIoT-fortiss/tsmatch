/**
 * Copyright (C) 2021 fortiss GmbH
 * @author Erkan Karabulut – "karabulut@fortiss.org"
 * @version 1.1
 * This file includes service request result page's UI and logic parts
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
import BottomNavigation from "../component/BottomNavigation";
import * as Colors from '../constant/string/Colors';

/**
 * Service requests' result page
 */
class AspectInsertResult extends React.Component {
    constructor(props) {
        super(props);
        this.state = {};
    }

    componentDidMount() {

    }

    render() {
        // Result of the describe request is sent from the previous describe page
        const params = this.props.route.params;

        // Create a list containing describe request results
        let monitoredAspectList = [];
        let nonMatchedLocationList = [];
        if (params.aspectInsertResult) {
            // create indentation
            monitoredAspectList.push(params.type + " " + this.props.messages.isMonitored);
            monitoredAspectList.push("\t" + params.function);
            for (let sensor in params.sensors) {
                monitoredAspectList.push("\t\t" + params.sensors[sensor]);
            }
        } else {
            monitoredAspectList.push(params.type + " " + this.props.messages.isNotMonitored);
            monitoredAspectList.push("\t" + params.error);
        }

        if (params.nonMatchedLocations && params.nonMatchedLocations.length > 0) {
            nonMatchedLocationList.push(this.props.messages.nonMatchedLocations);
            params.nonMatchedLocations.forEach(location => {
                let locationText = "\t" + location.building.name + ": " + location.building.address + ", Floor: " +
                    location.floor + ", Room: " + location.room;
                nonMatchedLocationList.push(locationText);
            });
        }

        return (
            <SafeAreaView style={styles.container}>
                <Text style={styles.describe}>
                    {this.props.messages.describe}
                </Text>
                <Text style={styles.successfulAspectMonitoring}>
                    {params.aspectInsertResult ? this.props.messages.successfulAspectMonitoring :
                        this.props.messages.unSuccessfulAspectMonitoring}
                </Text>
                <FlatList data={monitoredAspectList}
                          keyExtractor={(item, index) => index.toString()}
                          renderItem={({item, index}) => (
                              <View style={styles.listView}>
                                  <Text style={index === 0 ? styles.listHeader : styles.listContent}>
                                      {item}
                                  </Text>
                              </View>)}/>

                <FlatList data={nonMatchedLocationList}
                          keyExtractor={(item, index) => index.toString()}
                          renderItem={({item, index}) => (
                              <View style={styles.listView}>
                                  <Text style={index === 0 ? styles.listHeader : styles.listContent}>
                                      {item}
                                  </Text>
                              </View>)}/>
                {/* if the service request's response negative, then put a "try again" button
                which redirects users to describe page again */}
                {!params.aspectInsertResult ?
                    <TouchableOpacity style={styles.tryAgainButton}
                                      onPress={() => this.props.navigation.navigate('Describe')}>
                        <Text style={styles.tryAgainButtonText}>{this.props.messages.tryAgain}</Text>
                    </TouchableOpacity> : <TouchableOpacity/>
                }
                <View style={{flex: 7}}/>
                <BottomNavigation navigation={this.props.navigation}/>
            </SafeAreaView>
        );
    }
}

// CSS Style
let styles = EStyleSheet.create({
    container: {
        flex: 10,
        backgroundColor: "#FFF"
    },
    describe: {
        flex: 1,
        textAlign: 'center',
        margin: '10rem',
        fontSize: '40rem',
        fontWeight: 'bold',
        color: Colors.blue
    },
    successfulAspectMonitoring: {
        flex: 0.5,
        marginLeft: "15rem",
        fontWeight: 'bold',
        fontSize: '16rem',
        textAlign: "center",
        marginBottom: "20rem",
        color: Colors.blue
    },
    listHeader: {
        color: "white",
        backgroundColor: Colors.blue
    },
    listContent: {
        fontSize: "12rem",
        color: Colors.blue
    },
    listView: {
        flex: 1,
        marginHorizontal: "15rem",
        borderWidth: "1rem",
        borderColor: Colors.blue,
        backgroundColor: Colors.light_blue,
        color: Colors.blue
    },
    tryAgainButton: {
        flex: 0.5,
        borderWidth: "1rem",
        borderRadius: "5rem",
        borderColor: Colors.blue,
        backgroundColor: Colors.light_blue,
        width: "80rem",
        height: "30rem",
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-end",
        marginRight: "15rem"
    },
    tryAgainButtonText: {
        color: Colors.blue,
        fontSize: "12rem"
    }
});

// Connect to react redux
const mapStateToProps = (state) => ({
    messages: state.language.messages,
});

const mapDispatchToProps = {};

export default connect(mapStateToProps, mapDispatchToProps)(AspectInsertResult);
