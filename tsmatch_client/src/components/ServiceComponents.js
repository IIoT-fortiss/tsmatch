/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Collection of reusable UI components for service monitoring and file management.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Animated,
  FlatList,
  Modal,
  PermissionsAndroid,
  ToastAndroid,
} from 'react-native';
import EStyleSheet from 'react-native-extended-stylesheet';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import COLORS from '../theme/colors';
import * as RNFS from 'react-native-fs';

/**
 * Validates file extensions against allowed types
 * @param {string} filename - Name of file to validate
 * @returns {boolean} True if file extension is supported
 */
const isValidFileType = (filename) => {
  const validExtensions = ['.owl', '.wsdl', '.xml'];
  return validExtensions.some(ext => filename.toLowerCase().endsWith(ext));
};

/**
 * File Browser Component
 * Provides a modal interface for browsing and selecting files from device storage
 * Includes permission handling and storage location selection
 * 
 * @param {Function} onFileSelect - Handler for file selection
 * @param {Function} onCancel - Handler for modal dismissal
 */
export const FileBrowser = ({ onFileSelect, onCancel }) => {
  // Component state management
  const [currentPath, setCurrentPath] = useState(null);
  const [files, setFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showPicker, setShowPicker] = useState(true);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const isMountedRef = React.useRef(true);

  /**
   * Lifecycle cleanup to prevent memory leaks
   * Ensures state updates don't occur after unmounting
   */
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /**
   * Storage permission management
   * Handles checking and requesting necessary permissions
   */
  const checkPermission = React.useCallback(async () => {
    if (!isMountedRef.current) return;

    try {
      const granted = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE);
      if (isMountedRef.current) {
        setPermissionGranted(granted);

        if (!granted) {
          requestStoragePermission();
        }
      }
    } catch (err) {
    }
  }, [requestStoragePermission]);

  const requestStoragePermission = React.useCallback(async () => {
    if (!isMountedRef.current) {return;}

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
        {
          title: 'Storage Permission Needed',
          message: 'This app needs access to your files',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );

      if (isMountedRef.current) {
        setPermissionGranted(granted === PermissionsAndroid.RESULTS.GRANTED);
      }
    } catch (err) {
    }
  }, []);

  /**
   * Loads files from specified directory
   * Handles error cases and updates state safely
   * 
   * @param {string} path - Directory path to load files from
   */
  const loadFiles = async (path) => {
    if (!isMountedRef.current) return;

    if (!permissionGranted) {
      requestStoragePermission();
      return;
    }

    setIsLoading(true);
    try {
      // Check if path exists first
      const exists = await RNFS.exists(path).catch(() => false);
      if (!exists || !isMountedRef.current) {
        // Check if still mounted before updating state
        if (isMountedRef.current) {
          setFiles([]);
          setIsLoading(false);
        }
        return;
      }

      let result;
      try {
        result = await RNFS.readDir(path);
      } catch (err) {
        result = null;
      }

      // Stop if component has unmounted during async operation
      if (!isMountedRef.current) {
        return;
      }

      if (!result) {
        setFiles([]);
      } else {
        const safeResult = Array.isArray(result) ? result : [];
        setFiles(safeResult);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setFiles([]);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  };

  return (
    <Modal
      visible={true}
      transparent={true}
      onRequestClose={onCancel}
    >
      {/* Modal content structure */}
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* File browser container */}
        <View style={{
          width: '90%',
          height: 500,
          backgroundColor: '#fff',
          borderRadius: 10,
          overflow: 'hidden',
        }}>
          {/* Modal header with title and close button */}
          <View style={styles.modalHeader}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
              {showPicker ? 'Select Storage Location' : 'Select a File'}
            </Text>
            <TouchableOpacity onPress={onCancel}>
              <Icon name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Conditional rendering based on permissions and view state */}
          {!permissionGranted ? (
            // Permission request view
            <View style={styles.permissionView}>
              <Icon name="folder-lock" size={60} color={COLORS.blue} style={{ marginBottom: 20 }} />
              <Text style={{ fontSize: 18, color: COLORS.blue, textAlign: 'center', marginBottom: 20 }}>
                Storage access permission is required to browse files
              </Text>
              <TouchableOpacity
                style={{
                  backgroundColor: COLORS.blue,
                  paddingVertical: 12,
                  paddingHorizontal: 24,
                  borderRadius: 8,
                }}
                onPress={requestStoragePermission}
              >
                <Text style={{ color: '#fff', fontSize: 16 }}>Grant Permission</Text>
              </TouchableOpacity>
            </View>
          ) : showPicker ? (
            // Storage location picker view
            <View style={styles.storagePickerView}>
              <Text style={{
                fontSize: 18,
                color: COLORS.blue,
                textAlign: 'center',
                marginBottom: 20,
              }}>
                Choose where to look for files
              </Text>

              <View style={{ flexDirection: 'column', width: '100%' }}>
                {/* Internal Storage Button */}
                <TouchableOpacity
                  style={{
                    width: '100%',
                    padding: 15,
                    backgroundColor: '#e6f2ff',
                    borderRadius: 10,
                    marginBottom: 15,
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: COLORS.blue,
                  }}
                  onPress={() => {
                    try {
                      const path = RNFS.ExternalStorageDirectoryPath;
                      setCurrentPath(path);
                      loadFiles(path);
                      setShowPicker(false);
                    } catch (e) {
                    }
                  }}
                >
                  <Icon name="harddisk" size={32} color={COLORS.blue} />
                  <View style={{ marginLeft: 15 }}>
                    <Text style={{ color: COLORS.blue, fontSize: 16, fontWeight: 'bold' }}>
                      Internal Storage
                    </Text>
                    <Text style={{ color: COLORS.blue, fontSize: 14 }}>
                      Browse all files on your device
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* Downloads Button */}
                <TouchableOpacity
                  style={{
                    width: '100%',
                    padding: 15,
                    backgroundColor: '#e6f2ff',
                    borderRadius: 10,
                    marginBottom: 15,
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: COLORS.blue,
                  }}
                  onPress={() => {
                    try {
                      const path = RNFS.DownloadDirectoryPath || `${RNFS.ExternalStorageDirectoryPath}/Download`;
                      setCurrentPath(path);
                      loadFiles(path);
                      setShowPicker(false);
                    } catch (e) {
                    }
                  }}
                >
                  <Icon name="download" size={32} color={COLORS.blue} />
                  <View style={{ marginLeft: 15 }}>
                    <Text style={{ color: COLORS.blue, fontSize: 16, fontWeight: 'bold' }}>
                      Downloads
                    </Text>
                    <Text style={{ color: COLORS.blue, fontSize: 14 }}>
                      Access your downloaded files
                    </Text>
                  </View>
                </TouchableOpacity>

                {/* DCIM Button (for photos and videos) */}
                <TouchableOpacity
                  style={{
                    width: '100%',
                    padding: 15,
                    backgroundColor: '#e6f2ff',
                    borderRadius: 10,
                    marginBottom: 15,
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: COLORS.blue,
                  }}
                  onPress={() => {
                    try {
                      const path = `${RNFS.ExternalStorageDirectoryPath}/DCIM`;
                      setCurrentPath(path);
                      loadFiles(path);
                      setShowPicker(false);
                    } catch (e) {
                    }
                  }}
                >
                  <Icon name="camera" size={32} color={COLORS.blue} />
                  <View style={{ marginLeft: 15 }}>
                    <Text style={{ color: COLORS.blue, fontSize: 16, fontWeight: 'bold' }}>
                      Photos & Videos
                    </Text>
                    <Text style={{ color: COLORS.blue, fontSize: 14 }}>
                      Browse your media files
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            // File browser view
            <View style={styles.fileBrowserView}>
              {/* Current path display */}
              <View style={{
                backgroundColor: '#f5f5f5',
                padding: 10,
                borderBottomWidth: 1,
                borderBottomColor: '#ddd',
              }}>
                <Text numberOfLines={1} style={{ color: COLORS.blue }}>
                  {currentPath || 'No path selected'}
                </Text>
              </View>

              {/* Navigation buttons */}
              <View style={{
                flexDirection: 'row',
                padding: 8,
                borderBottomWidth: 1,
                borderBottomColor: '#ddd',
              }}>
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 8,
                    borderRadius: 4,
                    backgroundColor: '#e3f2fd',
                    marginRight: 8,
                  }}
                  onPress={() => {
                    if (!currentPath) {return;}

                    try {
                      const parts = currentPath.split('/');
                      parts.pop();
                      const parentPath = parts.join('/');

                      if (parts.length <= 1) {
                        setShowPicker(true);
                        return;
                      }

                      setCurrentPath(parentPath);
                      loadFiles(parentPath);
                    } catch (e) {
                    }
                  }}
                >
                  <Icon name="arrow-up" size={16} color={COLORS.blue} />
                  <Text style={{ marginLeft: 4, color: COLORS.blue }}>Up</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 8,
                    borderRadius: 4,
                    backgroundColor: '#e3f2fd',
                  }}
                  onPress={() => setShowPicker(true)}
                >
                  <Icon name="home" size={16} color={COLORS.blue} />
                  <Text style={{ marginLeft: 4, color: COLORS.blue }}>Storage</Text>
                </TouchableOpacity>
              </View>

              {/* File list - critical fixes for null array issues */}
              {isLoading ? (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: COLORS.blue }}>Loading files...</Text>
                </View>
              ) : (
                <FlatList
                  data={files}  // files is guaranteed to be an array now
                  keyExtractor={(_, index) => `file-${index}`}
                  renderItem={({ item }) => {
                    // Skip null items
                    if (!item) {return null;}

                    // Safely determine if directory
                    let isDir = false;
                    try {
                      // Multiple checks for isDirectory
                      if (typeof item.isDirectory === 'function') {
                        isDir = item.isDirectory();
                      } else if (typeof item.isDirectory === 'boolean') {
                        isDir = item.isDirectory;
                      }
                    } catch (err) {
                    }

                    // Calculate if the file is valid (only for files, not directories)
                    const isValidFile = isDir || isValidFileType(item.name);

                    return (
                      <TouchableOpacity
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          padding: 12,
                          borderBottomWidth: 1,
                          borderBottomColor: '#f0f0f0',
                          opacity: isDir || isValidFile ? 1 : 0.5, // Dim invalid files
                        }}
                        onPress={() => {
                          if (!item.path) {return;}

                          if (isDir) {
                            setCurrentPath(item.path);
                            loadFiles(item.path);
                          } else if (isValidFile) {
                            onFileSelect({
                              name: item.name || 'Unknown',
                              path: item.path,
                            });
                          } else {
                            // Show warning for invalid file types
                            ToastAndroid.showWithGravity(
                              'Please select an OWL, WSDL, or XML file',
                              ToastAndroid.SHORT,
                              ToastAndroid.CENTER
                            );
                          }
                        }}
                      >
                        <Icon
                          name={isDir ? 'folder' : 'file-document'}
                          size={24}
                          color={isDir ? COLORS.blue : (isValidFile ? '#888' : '#ccc')}
                          style={{ marginRight: 12 }}
                        />
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: isDir ? COLORS.blue : (isValidFile ? '#333' : '#999'),
                              fontSize: 14,
                            }}
                          >
                            {item.name || 'Unknown'}
                          </Text>
                          {!isDir && !isValidFile && (
                            <Text style={{
                              fontSize: 12,
                              color: '#999',
                              fontStyle: 'italic',
                            }}>
                              Invalid file type
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                  ListEmptyComponent={
                    <View style={{ padding: 20, alignItems: 'center' }}>
                      <Icon name="folder-open" size={48} color="#ccc" />
                      <Text style={{ marginTop: 10, color: '#999' }}>This folder is empty</Text>
                    </View>
                  }
                />
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

/**
 * Service List Modal Component
 * Displays available services with active/inactive status indicators
 * 
 * @param {boolean} visible - Controls modal visibility
 * @param {Function} onClose - Handler for modal dismissal
 * @param {Array} items - List of service items to display
 * @param {Function} onSelect - Handler for service selection
 * @param {Function} checkSensorActive - Function to check sensor status
 */
export const ServiceListModal = ({ visible, onClose, items = [], onSelect, checkSensorActive }) => {
  const sortedItems = items.sort((a, b) => a.label.localeCompare(b.label));

  // Animation for the pulsing indicator
  const [pulseAnim] = useState(new Animated.Value(1));

  // Start animation immediately when the component mounts, not just when visible
  useEffect(() => {
    // Configure pulsing animation
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );

    // Start the animation immediately
    pulseAnimation.start();

    // Cleanup
    return () => {
      pulseAnimation.stop();
    };
  }, [pulseAnim]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      presentationStyle="overFullScreen" // Ensure the modal overlays everything
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.solidModalOverlay}>
        {/* Ensure the same container dimensions as Area of Interest dropdown */}
        <View style={[styles.solidModalContainer, { width: '90%' }]}>
          <View style={styles.solidModalHeader}>
            <Text style={styles.solidModalTitle}>
              Available Services
            </Text>
            <TouchableOpacity
              onPress={onClose}
              style={styles.solidModalCloseButton}
            >
              <Icon name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Use the same maxHeight and padding as Area of Interest */}
          <View style={[styles.solidModalContent, { maxHeight: 300 }]}>
            <FlatList
              data={sortedItems}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => {
                // Check if sensor is active
                const isActive = checkSensorActive ? checkSensorActive(item.value) : false;
                return (
                  <TouchableOpacity
                    style={[
                      styles.solidModalItem,
                      isActive ? styles.activeSearchResultItem : styles.inactiveSearchResultItem,
                    ]}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                  >
                    <View style={styles.sensorItemWithStatus}>
                      {/* Dot indicator */}
                      <View style={[
                        styles.statusDot,
                        isActive ? styles.statusDotActive : styles.statusDotInactive,
                      ]} />

                      <Text style={styles.solidModalItemText}>{item.label}</Text>

                      {/* "ACTIVE" / "INACTIVE" badge */}
                      <View style={[
                        styles.badge,
                        isActive ? styles.badgeActive : styles.badgeInactive,
                      ]}>
                        <Text style={[
                          styles.badgeText,
                          isActive ? styles.badgeTextActive : styles.badgeTextInactive,
                        ]}>
                          {isActive ? 'ACTIVE' : 'INACTIVE'}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              }}
              contentContainerStyle={[styles.solidModalList, { paddingBottom: 0 }]}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

/**
 * Searchable Picker component
 * Combines a text input and a modal list for selecting items
 * Supports searching and highlights active/inactive status
 * 
 * @param {Array} items - List of items to display
 * @param {string} placeholder - Placeholder text for the input
 * @param {string} value - Selected value
 * @param {Function} onValueChange - Handler for value change
 * @param {Function} checkSensorActive - Function to check sensor status
 */
export const SearchablePicker = ({ items = [], placeholder, value, onValueChange, checkSensorActive }) => {
  // Initialize with empty string to avoid any default value
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [showModal, setShowModal] = useState(false);
  // Add this new state to track exact matches
  const [isExactMatch, setIsExactMatch] = useState(false);
  const selectedItem = items.find(item => item.value === value);

  // Animation for the pulsing indicator - activate immediately
  const [pulseAnim] = useState(new Animated.Value(1));

  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnimation.start();
    return () => {
      pulseAnimation.stop();
    };
  }, [pulseAnim]);

  // This useEffect might be causing the issue - we need to make sure it only
  // sets a value when we really have a selectedItem
  useEffect(() => {
    // Only set the query if we have a valid selectedItem
    if (selectedItem && selectedItem.label) {
      setQuery(selectedItem.label);
      setIsExactMatch(true); // When direct selection occurs, it's an exact match
    } else {
      // Force empty when no selection
      setQuery('');
      setIsExactMatch(false);
    }
  }, [selectedItem]);

  // Reset query when component mounts to ensure no default text
  useEffect(() => {
    // Clear on mount
    setQuery('');
    setIsExactMatch(false);

    return () => {
      // Clean up
    };
  }, []);

  useEffect(() => {
    if (selectedItem) {
      setQuery(selectedItem.label);
      setIsExactMatch(true);
    } else {
      // Clear query when no item is selected
      setQuery('');
      setIsExactMatch(false);
    }
  }, [value, selectedItem]);

  const filterItems = (text) => {
    setQuery(text);
    setShowResults(!!text);

    // Check if text exactly matches any item - only then we consider it an exact match
    const exactMatch = items.some(item => item.label === text);
    setIsExactMatch(exactMatch);

    // If there's an exact match but value doesn't match it, update the value
    if (exactMatch) {
      const matchingItem = items.find(item => item.label === text);
      if (matchingItem && matchingItem.value !== value) {
        onValueChange(matchingItem.value);
      }
    } else if (value && text !== selectedItem?.label) {
      // If text was edited and no longer matches the selected value, clear the selection
      onValueChange('');
    }
  };

  const handleSelect = (item) => {
    setQuery(item.label);
    setShowResults(false);
    setShowModal(false);
    setIsExactMatch(true);
    onValueChange(item.value);
  };

  const filteredItemsUnsorted = query ?
    items.filter(item =>
      item.label.toLowerCase().includes(query.toLowerCase())
    )
    : [...items];

  const filteredItems = filteredItemsUnsorted.sort((a, b) => {
    const aActive = checkSensorActive ? checkSensorActive(a.value) : false;
    const bActive = checkSensorActive ? checkSensorActive(b.value) : false;
    if (aActive && !bActive) {return -1;}
    if (!aActive && bActive) {return 1;}
    return a.label.localeCompare(b.label);
  });

  const isActive = value && checkSensorActive && checkSensorActive(value);

  return (
    <View style={styles.searchablePickerContainer}>
      <TextInput
        style={[
          styles.searchInputField,
          { textDecorationLine: 'none' },
        ]}
        value={query}
        onChangeText={filterItems}
        placeholder={placeholder || 'Search'}
        placeholderTextColor={COLORS.blue}
        defaultValue=""
      />

      {/* Only show active indicator when there's an exact match */}
      {isExactMatch && value && checkSensorActive && checkSensorActive(value) && (
        <View style={styles.activeIndicatorContainer}>
          <Animated.View
            style={[
              styles.selectedActiveSensorIndicator,
              { transform: [{ scale: pulseAnim }] },
            ]}
          />
          <Text style={styles.selectedActiveBadgeText}>ACTIVE</Text>
        </View>
      )}

      <View style={styles.iconContainer}>
        <TouchableOpacity onPress={() => {
          setShowModal(true);
        }}>
          <Icon name="format-list-bulleted" size={20} color={COLORS.blue} />
        </TouchableOpacity>
      </View>

      {showResults && filteredItems.length > 0 && (
        <View style={[styles.searchResultsContainer, { backgroundColor: '#fff' }]}>
          <ScrollView
            nestedScrollEnabled={true}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ backgroundColor: '#fff' }}
          >
            {filteredItems.map((item) => {
              const isActive = checkSensorActive ? checkSensorActive(item.value) : false;
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[
                    styles.searchResultItem,
                    isActive ? styles.activeSearchResultItem : styles.inactiveSearchResultItem,
                    { backgroundColor: '#fff', borderLeftWidth: isActive ? 4 : 0, borderLeftColor: '#22c55e' }
                  ]}
                  onPress={() => handleSelect(item)}
                >
                  <View style={styles.sensorItemWithStatus}>
                    {/* Make the indicator dot more visible */}
                    <View style={[
                      styles.statusDot,
                      isActive ? styles.statusDotActive : styles.statusDotInactive,
                      { width: 10, height: 10 }  // Increase size slightly
                    ]} />

                    <Text style={[
                      styles.searchResultText, 
                      { color: COLORS.blue, fontWeight: isActive ? '600' : '400' }
                    ]}>
                      {item.label}
                    </Text>

                    {/* "ACTIVE" / "INACTIVE" badge - make it more visible */}
                    <View style={[
                      styles.badge,
                      isActive ? styles.badgeActive : styles.badgeInactive,
                      { paddingHorizontal: 8, paddingVertical: 3 } // Slightly increase size
                    ]}>
                      <Text style={[
                        styles.badgeText,
                        isActive ? styles.badgeTextActive : styles.badgeTextInactive,
                        { fontSize: 10 } // Ensure text is readable
                      ]}>
                        {isActive ? 'ACTIVE' : 'INACTIVE'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      <ServiceListModal
        visible={showModal}
        onClose={() => setShowModal(false)}
        items={items}
        onSelect={handleSelect}
        checkSensorActive={checkSensorActive}
      />
    </View>
  );
};

/**
 * Custom Dropdown component
 * Renders a dropdown selector with a modal list of options
 * Supports item selection and custom styling
 * 
 * @param {string} label - Label for the dropdown
 * @param {string} value - Selected value
 * @param {Array} options - List of options to display
 * @param {Function} onSelect - Handler for item selection
 */
export const CustomDropdown = ({ label, value, options, onSelect }) => {
  const [showModal, setShowModal] = useState(false);

  return (
    <View style={styles.dropdownContainer}>
      <TouchableOpacity
        style={styles.dropdownTouchable}
        activeOpacity={0.7}
        onPress={() => setShowModal(true)}
      >
        <Text style={styles.customDropdownText}>
          {value || label}
        </Text>
        <Icon name="chevron-down" size={20} color={COLORS.blue} />
      </TouchableOpacity>

      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}
        statusBarTranslucent={true}
      >
        {/* Solid overlay */}
        <View style={styles.solidModalOverlay}>
          {/* Solid container with shadow and border */}
          <View style={styles.solidModalContainer}>
            {/* Blue header */}
            <View style={styles.solidModalHeader}>
              <Text style={styles.solidModalTitle}>Area of Interest</Text>
              <TouchableOpacity
                onPress={() => setShowModal(false)}
                style={styles.solidModalCloseButton}
              >
                <Icon name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* Solid content area with explicit white background */}
            <View style={styles.solidModalContent}>
              <FlatList
                data={options}
                keyExtractor={(item, index) => index.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.solidModalItem,
                      value === item && styles.solidModalItemSelected,
                    ]}
                    onPress={() => {
                      onSelect(item);
                      setShowModal(false);
                    }}
                  >
                    <Text style={styles.solidModalItemText}>{item}</Text>
                    {value === item && (
                      <Icon name="check" size={20} color={COLORS.blue} />
                    )}
                  </TouchableOpacity>
                )}
                contentContainerStyle={styles.solidModalList}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

/**
 * Modern color scheme
 * Defines a set of colors for consistent styling across the app
 */
export const ModernCOLORS = EStyleSheet.create({
  primary: '#2563eb',
  primaryLight: '#60a5fa',
  background: '#ffffff',
  surface: '#f8fafc',
  border: '#e2e8f0',
  text: '#1e293b',
  textSecondary: '#64748b',
  success: '#22c55e',
  error: '#ef4444',
  warning: '#f59e0b',
});

// Card component with shadow
export const Card = ({ children, style }) => (
  <Animated.View style={[{
    backgroundColor: ModernCOLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  }, style]}>
    {children}
  </Animated.View>
);

// Button component
export const Button = ({ onPress, title, icon, variant = 'primary' }) => {
  const [scale] = useState(new Animated.Value(1));
  const onPressIn = () => {
    Animated.spring(scale, { toValue: 0.95, useNativeDriver: true }).start();
  };
  const onPressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();
  };
  return (
    <TouchableOpacity onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut} activeOpacity={0.8}>
      <Animated.View style={[styles.button, styles[`button${variant}`], { transform: [{ scale }] }]}>
        {icon && <Icon name={icon} size={20} color={variant === 'primary' ? '#fff' : ModernCOLORS.primary} style={styles.buttonIcon} />}
        <Text style={[styles.buttonText, styles[`buttonText${variant}`]]}>{title}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Progress steps component
export const ProgressSteps = ({ steps, currentStep }) => (
  <View style={styles.stepsContainer}>
    {steps.map((step, index) => (
      <View key={index} style={styles.stepRow}>
        <View style={[styles.step, currentStep >= index && styles.stepActive]}>
          <Text style={[styles.stepNumber, currentStep >= index && styles.stepNumberActive]}>
            {index + 1}
          </Text>
        </View>
        <Text style={[styles.stepText, currentStep >= index && styles.stepTextActive]}>
          {step}
        </Text>
      </View>
    ))}
  </View>
);

// Form input group component
export const FormInputGroup = ({ label, children }) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    {children}
  </View>
);

// Standard input container component
export const StandardInputContainer = ({ children, style }) => (
  <View style={[styles.standardInputContainer, style]}>
    {children}
  </View>
);

// Request item component
export const RequestItem = ({ text, isExternal, onDelete, status, wasEverActive }) => {
  // Determine the actual display status based on wasEverActive flag
  let displayStatus = status;
  let statusIcon = 'clock-outline';
  let statusColor = '#d97706';
  
  // If the request was previously active but now offline/pending, show as "Offline"
  if (status !== 'active' && wasEverActive) {
    displayStatus = 'offline';
    statusIcon = 'wifi-off';
    statusColor = '#dc2626';
  } else if (status === 'pending') {
    statusIcon = 'clock-outline';
    statusColor = '#d97706';
  }

  // Determine badge styling based on display status
  const badgeStyle = displayStatus === 'offline' ? styles.offlineBadge : styles.pendingBadge;
  const textStyle = displayStatus === 'offline' ? styles.offlineBadgeText : styles.pendingBadgeText;
  
  return (
    <View style={styles.aspectItem}>
      <View style={styles.aspectItemContent}>
        {isExternal && (
          <View style={styles.externalBadge}>
            <Text style={styles.externalBadgeText}>External</Text>
          </View>
        )}
        
        {status && status !== 'active' && (
          <View style={[styles.statusBadge, badgeStyle]}>
            <Icon 
              name={statusIcon} 
              size={10} 
              color={statusColor} 
              style={styles.statusBadgeIcon}
            />
            <Text style={[styles.statusBadgeText, textStyle]}>
              {displayStatus === 'offline' ? 'Offline' : 'Pending'}
            </Text>
          </View>
        )}
        
        <Text style={styles.aspectItemText} numberOfLines={2}>{text}</Text>
      </View>
      
      <TouchableOpacity style={styles.deleteButton} onPress={onDelete}>
        <Icon name="trash-can-outline" size={20} color="#ef4444" />
      </TouchableOpacity>
    </View>
  );
};

// Toast notification component
export const ToastNotification = ({ visible, message, type, onDismiss }) => {
  const [animation] = useState(new Animated.Value(0));
  const dismissTimeoutRef = useRef(null);
  const animationInProgressRef = useRef(false);

  useEffect(() => {
    return () => {
      if (dismissTimeoutRef.current) {
        clearTimeout(dismissTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (visible && message && !animationInProgressRef.current) {
      animationInProgressRef.current = true;

      if (dismissTimeoutRef.current) {
        clearTimeout(dismissTimeoutRef.current);
        dismissTimeoutRef.current = null;
      }

      Animated.spring(animation, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }).start(() => {
        dismissTimeoutRef.current = setTimeout(() => {
          Animated.timing(animation, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }).start(() => {
            animationInProgressRef.current = false;
            onDismiss();
          });
        }, 3000);
      });
    }
  }, [visible, message, animation, onDismiss]);

  // Critical check: Only render when explicitly visible
  if (!visible || !message) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.toast,
        type === 'success' ? styles.toastSuccess : styles.toastError,
        {
          opacity: animation,
          transform: [
            {
              translateY: animation.interpolate({
                inputRange: [0, 1],
                outputRange: [50, 0],
              }),
            },
          ],
        },
      ]}
    >
      <View style={styles.toastContent}>
        <Icon
          name={type === 'success' ? 'check-circle' : 'alert-circle'}
          size={24}
          color="#ffffff"
        />
        <Text style={styles.toastMessage}>{message}</Text>
      </View>
    </Animated.View>
  );
};

/**
 * Connection Banner component
 * Displays network connection status and reconnecting state
 * 
 * @param {boolean} isConnected - Connection status
 * @param {boolean} reconnecting - Reconnecting state
 */
export const ConnectionBanner = ({ isConnected, reconnecting }) => {
  if (isConnected) return null;
  
  return (
    <View style={styles.connectionBanner}>
      <Icon 
        name="access-point-network-off" 
        size={16} 
        color="#fff" 
        style={styles.connectionBannerIcon} 
      />
      <Text style={styles.connectionBannerText}>
        {reconnecting ? 'Broker disconnected - Reconnecting...' : 'Broker offline'}
      </Text>
    </View>
  );
};

// Component styles
const styles = EStyleSheet.create({
  // Dropdown and modal styles
  searchablePickerContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
    position: 'relative',
    backgroundColor: '#fff',
    borderRadius: 8,
  },
  searchInputField: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: COLORS.blue,
    padding: 0,
  },
  iconContainer: {
    paddingLeft: 8,
    height: '100%',
    justifyContent: 'center',
  },
  searchResultsContainer: {
    position: 'absolute',
    top: '102%',
    left: -12,
    right: -12,
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderRadius: 8,
    backgroundColor: '#fff',
    maxHeight: 200,
    zIndex: 1000,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    overflow: 'hidden',
  },
  searchResultItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  activeSearchResultItem: {
    borderLeftWidth: 3,
    borderLeftColor: '#22c55e',
  },
  inactiveSearchResultItem: {},
  searchResultText: {
    fontSize: 14,
    color: COLORS.blue,
  },
  dropdownContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  dropdownTouchable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    paddingHorizontal: 4,
    backgroundColor: 'transparent',
  },
  customDropdownText: {
    fontSize: 16,
    color: COLORS.blue,
    flex: 1,
  },
  
  // Modal styles
  solidModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  solidModalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 24,
    width: '90%',
  },
  solidModalHeader: {
    backgroundColor: COLORS.blue,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  solidModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    flex: 1,
    paddingRight: 10,
  },
  solidModalCloseButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    padding: 8,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solidModalContent: {
    backgroundColor: '#ffffff',
    paddingVertical: 12,
    paddingHorizontal: 16,
    maxHeight: 300,
  },
  solidModalList: {
    backgroundColor: '#ffffff',
    paddingBottom: 0,
  },
  solidModalItem: {
    backgroundColor: '#f5f7fa',
    borderRadius: 10,
    padding: 12,
    marginBottom: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
  },
  solidModalItemSelected: {
    backgroundColor: COLORS.light_blue,
    borderWidth: 1,
    borderColor: COLORS.blue,
  },
  solidModalItemText: {
    fontSize: 16,
    color: COLORS.blue,
    fontWeight: '500',
    flex: 1,
  },

  // Button styles
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonprimary: {
    backgroundColor: ModernCOLORS.primary,
  },
  buttonsecondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: ModernCOLORS.primary,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  buttonTextprimary: {
    color: '#fff',
  },
  buttonTextsecondary: {
    color: ModernCOLORS.primary,
  },
  buttonIcon: {
    marginRight: 8,
  },

  // Progress steps styles
  stepsContainer: {
    marginVertical: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  step: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.blue + '50',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  stepActive: {
    borderColor: COLORS.blue,
    backgroundColor: COLORS.blue,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue + '50',
  },
  stepNumberActive: {
    color: '#fff',
  },
  stepText: {
    fontSize: 16,
    color: COLORS.blue + '80',
  },
  stepTextActive: {
    fontWeight: '600',
    color: COLORS.blue,
  },

  // Form styles
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.blue,
    marginBottom: 8,
  },
  standardInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.blue + '40',
    height: 48,
    paddingHorizontal: 12,
  },

  // Toast notification styles
  toast: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    borderRadius: 8,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
    flexDirection: 'row',
    alignItems: 'center',
  },
  toastSuccess: {
    backgroundColor: ModernCOLORS.success,
  },
  toastError: {
    backgroundColor: ModernCOLORS.error,
  },
  toastContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toastMessage: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 10,
    flex: 1,
  },

  // Sensor status styles
  sensorItemWithStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
    borderWidth: 1, 
    borderColor: 'rgba(0,0,0,0.1)',
  },
  statusDotActive: {
    backgroundColor: '#22c55e',
    borderWidth: 1,
    borderColor: '#16a34a'
  },
  statusDotInactive: {
    backgroundColor: '#d1d5db',
    borderWidth: 1,
    borderColor: '#9ca3af'
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 'auto',
  },
  badgeActive: {
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#86efac' 
  },
  badgeInactive: {
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#e5e7eb'
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#666',
  },
  badgeTextActive: {
    color: '#22c55e',
  },
  badgeTextInactive: {
    color: '#888',
  },
  activeIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'absolute',
    right: 45,
    top: '50%',
    marginTop: -6,
    zIndex: 2,
  },
  selectedActiveSensorIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 1,
    borderColor: 'white',
    elevation: 2,
    zIndex: 2,
  },
  selectedActiveBadgeText: {
    color: '#22c55e',
    fontSize: 8,
    fontWeight: 'bold',
    marginLeft: 4,
  },

  // Request item styles
  requestItemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 6,
  },
  requestItemTextContainer: {
    flex: 1,
  },
  requestItemText: {
    fontSize: 16,
    color: COLORS.blue,
    fontWeight: '600',
    lineHeight: 22,
  },
  requestItemExternal: {
    fontSize: 12,
    color: COLORS.blue + '80',
    marginTop: 2,
  },
  requestItemDelete: {
    padding: 8,
    marginLeft: 8,
  },

  // Aspect item styles
  aspectItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.blue + '20',
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginVertical: 6,
  },
  aspectItemContent: {
    flex: 1,
    marginRight: 8,
  },
  aspectItemText: {
    fontSize: 16,
    color: COLORS.blue,
    fontWeight: '600',
    lineHeight: 22,
  },
  externalBadge: {
    backgroundColor: '#e1f5fe',
    borderRadius: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  externalBadgeText: {
    color: '#01579b',
    fontSize: 12,
    fontWeight: '500',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  statusBadgeIcon: {
    marginRight: 4,
  },
  offlineBadge: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fee2e2',
  },
  pendingBadge: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fef3c7',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  offlineBadgeText: {
    color: '#dc2626',
  },
  pendingBadgeText: {
    color: '#d97706',
  },
  connectionBanner: {
    backgroundColor: '#ef4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginBottom: 8,
    borderRadius: 4,
  },
  connectionBannerIcon: {
    marginRight: 6,
  },
  connectionBannerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});

// Export styles for use in other files
export { styles };
