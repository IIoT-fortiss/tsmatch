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
import {View, Image, TouchableOpacity, Text, StyleSheet} from 'react-native';
import {connect} from 'react-redux';
import COLORS from '../../theme/colors';

/**
 * Bottom Navigation Component
 * Renders a customisable navigation bar at the bottom of the screen
 * with support for icons, labels and route navigation
 */
class BottomNavigation extends React.Component {
    /**
     * Initialises component state
     * @param {Object} props - Component properties
     */
    constructor(props) {
        super(props);
        this.state = {};
    }

    /**
     * Lifecycle method called after component mounting
     * Reserved for future implementation
     */
    componentDidMount() {
    }

    render() {
        // Define navigation items with their respective routes, icons, and labels
        const navItems = [
            { route: 'Home', icon: require("../../asset/image/home.png"), label: "Home" },
            { route: 'Discover', icon: require("../../asset/image/discover.png"), label: "Discover" },
            { route: 'Describe', icon: require("../../asset/image/describe.png"), label: "Services" },
            { route: 'Updates', icon: require("../../asset/image/graph.png"), label: "Monitor" }
        ];
        
        return (
            <View style={this.props.style}>
                <View style={styles.bottomNavigation}>
                    {/* Map through navigation items to create buttons */}
                    {navItems.map((item, index) => (
                        <View key={index} style={styles.navigationItem}>
                            <TouchableOpacity
                                style={styles.navButton}
                                onPress={() => this.props.navigation.navigate(item.route)}
                            >
                                <View style={styles.navigationIconWrapper}>
                                    <Image source={item.icon} style={styles.navigationIcon}/>
                                </View>
                                <Text style={styles.navigationLabel}>{item.label}</Text>
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            </View>
        );
    }
}

/**
 * Stylesheet configuration using EStyleSheet
 * Defines appearance for navigation bar and its elements
 */
let styles = StyleSheet.create({
    // Container for the entire navigation bar
    bottomNavigation: {
        borderTopColor: 'black',
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        borderTopWidth: 1,
        backgroundColor: COLORS.blue,
        paddingVertical: 6,
    },
    // Individual navigation item container
    navigationItem: {
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        flex: 1,
    },
    // Touchable button styling
    navButton: {
        alignItems: 'center',
        padding: 4,
    },
    // Wrapper View carries the borderRadius — Image itself cannot
    navigationIconWrapper: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: 'white',
        overflow: 'hidden',
        marginBottom: 2,
        justifyContent: 'center',
        alignItems: 'center',
    },
    // Navigation icon appearance
    navigationIcon: {
        width: 28,
        height: 28,
        resizeMode: 'contain',
    },
    // Navigation label text styling
    navigationLabel: {
        color: 'white',
        fontSize: 10,
        fontWeight: '500',
        marginTop: 0,
    },
    // Active state text styling
    activeText: {
        color: '#FFF',
        fontSize: 10,
        fontWeight: '600',
        marginTop: 2
    },
    // Inactive state text styling
    inactiveText: {
        color: '#e6e6e6',
        fontSize: 10,
        fontWeight: '500',
        marginTop: 2
    },
});

/**
 * Maps Redux state to component props
 * @param {Object} state - Current Redux state
 * @returns {Object} Props derived from state
 */
const mapStateToProps = (state) => ({
    messages: state.language.messages,
});

/**
 * Maps Redux dispatch actions to props
 * Currently empty but reserved for future implementations
 */
const mapDispatchToProps = {};

/**
 * Connects component to Redux store and exports
 */
export default connect(mapStateToProps, mapDispatchToProps)(BottomNavigation);
