/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Settings screen for enabling background sensor monitoring and 
 * configuring notification preferences.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Switch,
  ScrollView,
  Alert,
} from 'react-native';
import { connect } from 'react-redux';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import COLORS from '../theme/colors';
import BackgroundMonitoringService from '../service/BackgroundMonitoringService';
import ThresholdNotificationService from '../service/ThresholdNotificationService';

class Settings extends React.Component {
  constructor(props) {
    super(props);
    
    this.state = {
      backgroundMonitoringEnabled: BackgroundMonitoringService.isEnabled(),
      detailedNotificationsEnabled: BackgroundMonitoringService.isDetailedNotificationsEnabled(),
      thresholdNotificationsEnabled: true // Default to true
    };
    
    this.callbackId = null;
  }

  async componentDidMount() {
    // Setup notification channels
    await BackgroundMonitoringService.setupNotifications();
    
    // Register for state changes
    this.callbackId = BackgroundMonitoringService.addStateChangeListener((enabled, detailed) => {
      this.setState({ 
        backgroundMonitoringEnabled: enabled,
        detailedNotificationsEnabled: detailed
      });
    });

    // Get current threshold notification settings
    try {
      const isEnabled = ThresholdNotificationService.settings?.enabled ?? true;
      this.setState({
        thresholdNotificationsEnabled: isEnabled
      });
    } catch (error) {
      console.error('Error fetching threshold notification settings:', error);
    }
  }
  
  componentWillUnmount() {
    // Clean up listener when component unmounts
    if (this.callbackId !== null) {
      BackgroundMonitoringService.removeStateChangeListener(this.callbackId);
    }
  }

  toggleBackgroundMonitoring = async () => {
    try {
      await BackgroundMonitoringService.toggleEnabled();
      // State will be updated through the listener
    } catch (error) {
      console.error('Error toggling background monitoring:', error);
      Alert.alert(
        'Notification Error',
        'Could not toggle background monitoring. Please check notification permissions.',
        [{ text: 'OK' }]
      );
    }
  };

  toggleDetailedNotifications = async () => {
    try {
      await BackgroundMonitoringService.toggleDetailedNotifications();
      // State will be updated through the listener
    } catch (error) {
      console.error('Error toggling detailed notifications:', error);
    }
  };

  toggleThresholdNotifications = async () => {
    try {
      const newValue = !this.state.thresholdNotificationsEnabled;
      await ThresholdNotificationService.setEnabled(newValue);
      this.setState({ thresholdNotificationsEnabled: newValue });
    } catch (error) {
      console.error('Error toggling threshold notifications:', error);
      Alert.alert(
        'Notification Error',
        'Could not toggle threshold notifications. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  render() {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => this.props.navigation.goBack()}
          >
            <Icon name="arrow-left" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>
        
        <ScrollView style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Sensor Monitoring</Text>
            
            <View style={styles.settingItem}>
              <View style={styles.settingInfo}>
                <Icon
                  name="access-point"
                  size={22}
                  color={this.state.backgroundMonitoringEnabled ? COLORS.blue : "#64748b"}
                  style={styles.settingIcon}
                />
                <View>
                  <Text style={styles.settingTitle}>Background Monitoring</Text>
                  <Text style={styles.settingDescription}>
                    Receive sensor updates even when the app is closed
                  </Text>
                </View>
              </View>
              <Switch
                value={this.state.backgroundMonitoringEnabled}
                onValueChange={this.toggleBackgroundMonitoring}
                trackColor={{ false: "#d1d5db", true: COLORS.blue + "80" }}
                thumbColor={this.state.backgroundMonitoringEnabled ? COLORS.blue : "#f4f3f4"}
              />
            </View>
            
            {this.state.backgroundMonitoringEnabled && (
              <View style={styles.settingItem}>
                <View style={styles.settingInfo}>
                  <Icon
                    name="bell-outline"
                    size={22}
                    color={this.state.detailedNotificationsEnabled ? COLORS.blue : "#64748b"}
                    style={styles.settingIcon}
                  />
                  <View>
                    <Text style={styles.settingTitle}>Detailed Sensor Notifications</Text>
                    <Text style={styles.settingDescription}>
                      Show current, minimum, and maximum values in notifications
                    </Text>
                  </View>
                </View>
                <Switch
                  value={this.state.detailedNotificationsEnabled}
                  onValueChange={this.toggleDetailedNotifications}
                  trackColor={{ false: "#d1d5db", true: COLORS.blue + "80" }}
                  thumbColor={this.state.detailedNotificationsEnabled ? COLORS.blue : "#f4f3f4"}
                />
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Alert Settings</Text>
            
            <View style={styles.settingItem}>
              <View style={styles.settingInfo}>
                <Icon
                  name="bell-alert-outline"
                  size={22}
                  color={this.state.thresholdNotificationsEnabled ? COLORS.blue : "#64748b"}
                  style={styles.settingIcon}
                />
                <View>
                  <Text style={styles.settingTitle}>Threshold Notifications</Text>
                  <Text style={styles.settingDescription}>
                    Get alerted when sensor values exceed your set thresholds
                  </Text>
                </View>
              </View>
              <Switch
                value={this.state.thresholdNotificationsEnabled}
                onValueChange={this.toggleThresholdNotifications}
                trackColor={{ false: "#d1d5db", true: COLORS.blue + "80" }}
                thumbColor={this.state.thresholdNotificationsEnabled ? COLORS.blue : "#f4f3f4"}
              />
            </View>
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
    backgroundColor: COLORS.blue,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 16,
  },
  settingIcon: {
    marginRight: 12,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  settingDescription: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
    maxWidth: '90%',
  },
});

const mapStateToProps = (state) => ({
  messages: state.language.messages,
});

export default connect(mapStateToProps)(Settings);
