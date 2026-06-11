/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Form component for configuring and submitting service monitoring requests.
 */

import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import COLORS from '../theme/colors';
import MeasurementUnitService from '../service/MeasurementUnitService';
import {
  FormInputGroup,
  StandardInputContainer,
  SearchablePicker,
  CustomDropdown,
  FileBrowser,
} from './ServiceComponents';

export default function DescribeForm({
  measurementState,
  setMeasurementState,
  sensorList,
  sensorActiveCache,
  isSensorActive,
  messages,
  onSubmit,
  submissionInProgress,
}) {
  const [showFileBrowser, setShowFileBrowser] = useState(false);

  const getAreaOfInterestList = () => [
    messages.perDevice,
    messages.perRoom,
    messages.perFloor,
    messages.perBuilding,
  ].filter(Boolean);

  const activeStyle = measurementState.selectedMeasurementType &&
    sensorList.some(s => s.value === measurementState.selectedMeasurementType) ?
    (isSensorActive(measurementState.selectedMeasurementType) ?
      formStyles.activeSearchContainer :
      formStyles.inactiveSearchContainer) :
    null;

  return (
    <View style={formStyles.card}>
      <View style={formStyles.cardHeader}>
        <Icon name="tune" size={22} color={COLORS.blue} />
        <Text style={formStyles.cardTitle}>Configure Request</Text>
      </View>

      <View style={formStyles.formContainer}>
        <View style={formStyles.searchPickerContainer}>
          <FormInputGroup label="Select Measurement Type">
            <StandardInputContainer style={[activeStyle, { overflow: 'visible' }]}>
              <SearchablePicker
                items={sensorList}
                placeholder={messages.search || 'Search...'}
                value={measurementState.selectedMeasurementType}
                onValueChange={(value) =>
                  setMeasurementState(prev => ({ ...prev, selectedMeasurementType: value }))
                }
                checkSensorActive={isSensorActive}
              />
            </StandardInputContainer>
          </FormInputGroup>
        </View>

        <FormInputGroup label="Area of Interest">
          <StandardInputContainer>
            <CustomDropdown
              label="Select area..."
              value={measurementState.areaOfInterest}
              options={getAreaOfInterestList()}
              onSelect={(value) =>
                setMeasurementState(prev => ({ ...prev, areaOfInterest: value }))
              }
            />
          </StandardInputContainer>
        </FormInputGroup>

        <FormInputGroup label="Threshold Value">
          <StandardInputContainer>
            <TextInput
              style={formStyles.standardInput}
              value={measurementState.threshold}
              onChangeText={(text) =>
                setMeasurementState(prev => ({ ...prev, threshold: text }))
              }
              keyboardType="numeric"
            />
            <Text style={formStyles.unitText}>
              {MeasurementUnitService.getUnitOfMeasurementByAspect(
                measurementState.selectedMeasurementType
              )}
            </Text>
          </StandardInputContainer>
        </FormInputGroup>

        <View style={formStyles.fileImportOption}>
          <TouchableOpacity
            style={formStyles.checkboxRow}
            onPress={() =>
              setMeasurementState(prev => ({
                ...prev,
                serviceRequestViaFile: !prev.serviceRequestViaFile,
              }))
            }
          >
            <View style={[
              formStyles.checkbox,
              measurementState.serviceRequestViaFile && formStyles.checkboxChecked,
            ]}>
              {measurementState.serviceRequestViaFile && (
                <Icon name="check" size={16} color="#fff" />
              )}
            </View>
            <Text style={formStyles.checkboxLabel}>Import from File</Text>
          </TouchableOpacity>

          {measurementState.serviceRequestViaFile && (
            <>
              <Text style={formStyles.fileImportNote}>
                Pick an OWL, WSDL or XML file describing a service
              </Text>
              <View style={formStyles.fileSelector}>
                <TouchableOpacity
                  style={formStyles.fileSelectorButton}
                  onPress={() => setShowFileBrowser(true)}
                >
                  <Icon name="file-upload" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={formStyles.fileSelectorButtonText}>Select File</Text>
                </TouchableOpacity>

                {measurementState.pickedFileName !== messages.fileNotSelected && (
                  <View style={formStyles.selectedFile}>
                    <Text style={formStyles.selectedFileName} numberOfLines={1}>
                      {measurementState.pickedFileName}
                    </Text>
                  </View>
                )}
              </View>
            </>
          )}
        </View>
      </View>

      <TouchableOpacity
        style={[formStyles.submitButton, submissionInProgress && formStyles.submitButtonDisabled]}
        activeOpacity={0.7}
        onPress={onSubmit}
        disabled={submissionInProgress}
      >
        <Text style={formStyles.submitButtonText}>
          {submissionInProgress ? 'Submitting...' : 'Submit Request'}
        </Text>
      </TouchableOpacity>

      {showFileBrowser && (
        <FileBrowser
          onFileSelect={(file) => {
            setMeasurementState(prev => ({
              ...prev,
              pickedFileName: file.name,
              pickedFileURI: file.path,
            }));
            setShowFileBrowser(false);
          }}
          onCancel={() => setShowFileBrowser(false)}
        />
      )}
    </View>
  );
}

const formStyles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 3,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.blue + '20',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.blue,
    marginLeft: 12,
    flex: 1,
  },
  formContainer: {
    marginBottom: 8,
    position: 'relative',
    overflow: 'visible',
  },
  searchPickerContainer: {
    position: 'relative',
    overflow: 'visible',
  },
  standardInput: {
    height: '100%',
    fontSize: 15,
    color: COLORS.blue,
    padding: 0,
    flex: 1,
  },
  unitText: {
    fontSize: 14,
    color: COLORS.blue,
    marginLeft: 'auto',
    marginRight: 4,
  },
  fileImportOption: {
    marginTop: 8,
  },
  fileImportNote: {
    fontSize: 13,
    color: COLORS.blue + '90',
    marginTop: 8,
    marginBottom: 4,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkboxChecked: {
    backgroundColor: COLORS.blue,
  },
  checkboxLabel: {
    fontSize: 15,
    color: COLORS.blue,
    fontWeight: '500',
  },
  fileSelector: {
    marginTop: 12,
  },
  fileSelectorButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  fileSelectorButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  selectedFile: {
    marginTop: 12,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.blue + '30',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.blue + '08',
  },
  selectedFileName: {
    flex: 1,
    fontSize: 14,
    color: COLORS.blue,
  },
  submitButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    elevation: 2,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  activeSearchContainer: {
    borderColor: '#22c55e',
    borderWidth: 1.5,
  },
  inactiveSearchContainer: {
    borderColor: '#94a3b8',
    borderWidth: 1.5,
  },
});
