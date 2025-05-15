/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: UI and logic for submitting new sensor monitoring service requests.
 */

import React from 'react';
import { View, Text, TextInput, TouchableOpacity, SafeAreaView, ScrollView } from 'react-native';
import EStyleSheet from 'react-native-extended-stylesheet';
import { connect } from 'react-redux';
import AspectService from '../service/AspectService';
import * as COLORS from '../constant/common/COLORS';

class SubmitRequest extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      request: {
        featureOfInterest: '',
        description: '',
      },
    };
  }

  handleSaveRequest = async () => {
    const { featureOfInterest, description } = this.state.request;

    if (!featureOfInterest || !description) {
      this.showToast('Please fill in all required fields.');
      return;
    }

    try {
      const requestData = {
        ...this.state.request,
        timestamp: Date.now(),
        status: "active",
        featureOfInterest: this.state.request.featureOfInterest || this.props.aspect?.featureOfInterest || ""
      };

      if (requestData.featureOfInterest?.toLowerCase().includes('acoustic') || 
          requestData.featureOfInterest?.toLowerCase().includes('sound')) {
        requestData.type = 'acoustic';
        console.log("Setting acoustic type for request");
      }

      console.log("Saving request:", JSON.stringify(requestData, null, 2));

      const savedRequest = AspectService.saveRequest(requestData);

      const verifyRequest = AspectService.findRequestById(savedRequest.id);
      console.log("Verification - request found:", verifyRequest !== null);

      this.showToast(this.props.messages.successCreateRequestBody);

      this.props.navigation.navigate("ActiveRequestList");
    } catch (error) {
      console.error("Error saving request:", error);
      this.showToast("Error saving request. Please try again.");
    }
  };

  showToast = (message) => {
    console.log(message); // Replace with actual toast implementation
  };

  render() {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.contentContainer}>
          <Text style={styles.title}>Submit Request</Text>
          <TextInput
            style={styles.input}
            placeholder="Feature of Interest"
            value={this.state.request.featureOfInterest}
            onChangeText={(text) =>
              this.setState({ request: { ...this.state.request, featureOfInterest: text } })
            }
          />
          <TextInput
            style={styles.input}
            placeholder="Description"
            value={this.state.request.description}
            onChangeText={(text) =>
              this.setState({ request: { ...this.state.request, description: text } })
            }
          />
          <TouchableOpacity style={styles.button} onPress={this.handleSaveRequest}>
            <Text style={styles.buttonText}>Save Request</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }
}

const styles = EStyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  contentContainer: {
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.blue,
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    backgroundColor: '#ffffff',
  },
  button: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

const mapStateToProps = (state) => ({
  messages: state.language.messages,
  aspect: state.aspect.selectedAspect,
});

export default connect(mapStateToProps)(SubmitRequest);