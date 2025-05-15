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

const SortMenu = ({ visible, position, currentSortMethod, onSortSelect, onClose }) => {
  if (!visible || !position) return null;

  const sortOptions = [
    { label: "Last Updated", value: "updated" },
    { label: "Newest First", value: "newest" },
    { label: "Sensor Type", value: "type" },
    { label: "Alphabetical", value: "alpha" }
  ];

  // Calculate position styles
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
          {/* Remove the arrow element that was here */}
          <View style={styles.sortMenu}>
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

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999
  },
  sortDropdownContainer: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
  },
  // Remove the sortDropdownArrow style that was here
  sortMenu: {
    backgroundColor: "#ffffff",
    borderRadius: 8,
    paddingVertical: 4,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: "#e2e8f0",
    width: 170,
    marginTop: 2  // Reduced from 8 to 2
  },
  sortMenuItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  noBottomBorder: {
    borderBottomWidth: 0
  },
  sortMenuItemSelected: {
    backgroundColor: "#f1f5f9"
  },
  sortMenuText: {
    fontSize: 14,
    fontWeight: "500",
  },
  checkIcon: {
    marginLeft: 4
  }
});

export default SortMenu;
