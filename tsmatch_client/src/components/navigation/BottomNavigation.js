/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Erkan Karabulut – karabulut@fortiss.org
 * @editor Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Bottom navigation component UI and functionality with dynamic items and updated styling.
 */

import React from 'react';
import {View, Image, TouchableOpacity, Text} from 'react-native';
import {connect} from 'react-redux';
import EStyleSheet from 'react-native-extended-stylesheet';
import COLORS from '../../theme/colors';

/**
 * @file Bottom navigation component
 */
class BottomNavigation extends React.Component {
    constructor(props) {
        super(props);
        this.state = {};
    }

    componentDidMount() {
    }

    render() {
        // Define navigation items with their routes, icons, and labels
        const navItems = [
            { route: 'Home', icon: require("../../asset/image/home.png"), label: "Home" },
            { route: 'Discover', icon: require("../../asset/image/discover.png"), label: "Discover" },
            { route: 'Describe', icon: require("../../asset/image/describe.png"), label: "Services" },
            { route: 'Updates', icon: require("../../asset/image/graph.png"), label: "Monitor" }
        ];
        
        return (
            <View style={this.props.style}>
                <View style={styles.bottomNavigation}>
                    {navItems.map((item, index) => (
                        <View key={index} style={styles.navigationItem}>
                            <TouchableOpacity 
                                style={styles.navButton}
                                onPress={() => this.props.navigation.navigate(item.route)}
                            >
                                <Image source={item.icon} style={styles.navigationIcon}/>
                                <Text style={styles.navigationLabel}>{item.label}</Text>
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            </View>
        );
    }
}

// CSS styles
let styles = EStyleSheet.create({
    bottomNavigation: {
        borderTopColor: 'black',
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        borderTopWidth: 1,
        backgroundColor: '$primary',
        paddingVertical: "2rem",
    },
    navigationItem: {
        flexDirection: 'column',
        justifyContent: "center",
        alignItems: "center",
        flex: 1,
    },
    navButton: {
        alignItems: 'center',
        padding: "2rem",
    },
    navigationIcon: {
        backgroundColor: "white",
        width: "36rem",
        height: "36rem",
        borderRadius: "18rem",
        marginBottom: "2rem",
    },
    navigationLabel: {
        color: 'white',
        fontSize: '8rem',
        fontWeight: '500',
        marginTop: '0rem',
    },
    
    activeText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '600',
        marginTop: 2
    },
    
    inactiveText: {
        color: '#e6e6e6',
        fontSize: 10,
        fontWeight: '500',
        marginTop: 2
    },
});

/**
 * map states to redux props
 */
const mapStateToProps = (state) => ({
    messages: state.language.messages,
});

const mapDispatchToProps = {};

/**
 * connect to react redux redux
 */
export default connect(mapStateToProps, mapDispatchToProps)(BottomNavigation);
