/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * 
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Dropdown sort menu component with selectable sorting options and backdrop dismissal.
 */

import React from 'react';
import { View, Text, TouchableOpacity, TouchableWithoutFeedback, StyleSheet } from 'react-native';
import Icon from "react-native-vector-icons/MaterialCommunityIcons";
import COLORS from '../../theme/colors';

/**
 * SortMenu Component
 * Renders a dropdown menu for sorting options with backdrop dismissal
 * 
 * @param {boolean} visible - Controls menu visibility
 * @param {Object} position - Menu position coordinates and dimensions
 * @param {string} currentSortMethod - Currently selected sorting method
 * @param {Function} onSortSelect - Handler for sort option selection
 * @param {Function} onClose - Handler for menu dismissal
 */
const SortMenu = ({ visible, position, currentSortMethod, onSortSelect, onClose }) => {
  // Early return if menu should not be displayed
  if (!visible || !position) return null;

  /**
   * Available sorting options with labels and values
   * Organised from most commonly used to least used
   */
  const sortOptions = [
    { label: "Last Updated", value: "updated" },
    { label: "Newest First", value: "newest" },
    { label: "Sensor Type", value: "type" },
    { label: "Alphabetical", value: "alpha" }
  ];

  /**
   * Calculate absolute positioning for the menu
   * Positions the menu below the trigger element with proper spacing
   */
  const menuPositionStyle = {
    position: 'absolute',
    top: position.y + position.height + 1,
    left: position.x,
    zIndex: 1000
  };

  return (
    <TouchableWithoutFeedback onPress={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sortDropdownContainer, menuPositionStyle]}>
          <View style={styles.sortMenu}>
            {/* Map through sort options to create menu items */}
            {sortOptions.map((option, index) => {
              const isSelected = option.value === currentSortMethod;
              const isLast = index === sortOptions.length - 1;
              
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[
                    styles.sortMenuItem,
                    isLast && styles.noBottomBorder,
                    isSelected && styles.sortMenuItemSelected
                  ]}
                  onPress={() => onSortSelect(option.value)}
                >
                  <Text style={[
                    styles.sortMenuText,
                    isSelected ? { color: COLORS.blue, fontWeight: '600' } : { color: '#475569' }
                  ]}>
                    {option.label}
                  </Text>
                  {/* Display checkmark for selected option */}
                  {isSelected && (
                    <Icon name="check" size={16} color={COLORS.blue} style={styles.checkIcon} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </TouchableWithoutFeedback>
  );
};

/**
 * Component styles
 * Organised by layout hierarchy:
 * - Backdrop and container positioning
 * - Menu appearance and borders
 * - Individual menu items and states
 */
const styles = StyleSheet.create({
  // Full-screen touchable backdrop
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999
  },
  // Container with drop shadow
  sortDropdownContainer: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  // Menu wrapper with borders and padding
  sortMenu: {
    backgroundColor: "#ffffff",
    borderRadius: 8,
    paddingVertical: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: "#e2e8f0",
    width: 170,
    marginTop: 2
  },
  // Individual menu item styling
  sortMenuItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  // Remove bottom border from last item
  noBottomBorder: {
    borderBottomWidth: 0
  },
  // Selected item highlighting
  sortMenuItemSelected: {
    backgroundColor: "#f1f5f9"
  },
  // Menu text styling
  sortMenuText: {
    fontSize: 14,
    fontWeight: "500",
  },
  // Checkmark icon positioning
  checkIcon: {
    marginLeft: 4
  }
});

export default SortMenu;
