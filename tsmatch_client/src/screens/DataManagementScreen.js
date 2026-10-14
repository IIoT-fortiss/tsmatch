/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Data management screen for viewing storage statistics and clearing sensor data.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { connect } from 'react-redux';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import COLORS from '../theme/colors';

class DataManagementScreen extends React.Component {

  handleClearObservations = () => {
    Alert.alert(
      'Clear Observations',
      'Delete all stored sensor observations? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => this.props.dispatch({ type: 'RESET_OBSERVATIONS' }),
        },
      ]
    );
  };

  handleClearRequests = () => {
    Alert.alert(
      'Clear Requests',
      'Delete all active monitoring requests? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => this.props.dispatch({ type: 'REMOVE_ALL_REQUESTS' }),
        },
      ]
    );
  };

  handleClearAll = () => {
    Alert.alert(
      'Clear All Data',
      'Delete all observations, requests and device data? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            this.props.dispatch({ type: 'RESET_OBSERVATIONS' });
            this.props.dispatch({ type: 'REMOVE_ALL_REQUESTS' });
            this.props.dispatch({ type: 'RESET_DEVICES' });
          },
        },
      ]
    );
  };

  render() {
    const { observationList = [], requestList = [], deviceList = [] } = this.props;

    const stats = [
      { label: 'Observations', count: observationList.length, icon: 'chart-line' },
      { label: 'Active Requests', count: requestList.length, icon: 'format-list-checks' },
      { label: 'Known Devices', count: deviceList.length, icon: 'devices' },
    ];

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => this.props.navigation.goBack()}
          >
            <Icon name="arrow-left" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Data Management</Text>
        </View>

        <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>

          {/* Storage Statistics */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Storage Statistics</Text>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.statRow}>
                <Icon name={stat.icon} size={20} color={COLORS.blue} style={styles.statIcon} />
                <Text style={styles.statLabel}>{stat.label}</Text>
                <Text style={styles.statCount}>{stat.count}</Text>
              </View>
            ))}
          </View>

          {/* Selective Clear */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Clear Data</Text>

            <TouchableOpacity style={styles.actionItem} onPress={this.handleClearObservations} activeOpacity={0.7}>
              <View style={styles.actionInfo}>
                <Icon name="chart-line" size={22} color={COLORS.blue} style={styles.actionIcon} />
                <View>
                  <Text style={styles.actionTitle}>Clear Observations</Text>
                  <Text style={styles.actionDescription}>Remove all stored sensor readings</Text>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color="#999" />
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionItem} onPress={this.handleClearRequests} activeOpacity={0.7}>
              <View style={styles.actionInfo}>
                <Icon name="format-list-checks" size={22} color={COLORS.blue} style={styles.actionIcon} />
                <View>
                  <Text style={styles.actionTitle}>Clear Requests</Text>
                  <Text style={styles.actionDescription}>Remove all active monitoring requests</Text>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color="#999" />
            </TouchableOpacity>
          </View>

          {/* Danger Zone */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, styles.dangerTitle]}>Danger Zone</Text>
            <TouchableOpacity style={[styles.actionItem, styles.dangerItem]} onPress={this.handleClearAll} activeOpacity={0.7}>
              <View style={styles.actionInfo}>
                <Icon name="delete-forever" size={22} color="#ef4444" style={styles.actionIcon} />
                <View>
                  <Text style={[styles.actionTitle, styles.dangerText]}>Clear All Data</Text>
                  <Text style={styles.actionDescription}>Remove all observations, requests and devices</Text>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color="#ef4444" />
            </TouchableOpacity>
          </View>

        </ScrollView>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    gap: 16,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  dangerTitle: {
    color: '#ef4444',
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  statIcon: {
    marginRight: 12,
  },
  statLabel: {
    flex: 1,
    fontSize: 15,
    color: '#374151',
  },
  statCount: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.blue,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  dangerItem: {
    borderBottomWidth: 0,
  },
  actionInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionIcon: {
    marginRight: 12,
  },
  actionTitle: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  dangerText: {
    color: '#ef4444',
  },
  actionDescription: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
});

const mapStateToProps = (state) => ({
  observationList: state.observation?.observationList || [],
  requestList: state.request?.requestList || [],
  deviceList: state.device?.deviceList || [],
});

export default connect(mapStateToProps)(DataManagementScreen);
