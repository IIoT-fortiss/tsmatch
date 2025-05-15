/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Typography definitions for consistent text styling across the app.
 */

// Font weight mappings
export const FontFamily = {
  light: 'normal',
  regular: 'normal',
  medium: '500',
  bold: 'bold',
};

// Centralized font sizes
export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

// Common text styles used throughout the app
export const TextStyle = {
  heading1: {
    fontSize: FontSize.xxl,
    fontWeight: FontFamily.bold,
  },
  heading2: {
    fontSize: FontSize.xl,
    fontWeight: FontFamily.bold,
  },
  body: {
    fontSize: FontSize.md,
    fontWeight: FontFamily.regular,
  },
  caption: {
    fontSize: FontSize.sm,
    fontWeight: FontFamily.regular,
  },
};
