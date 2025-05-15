/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Centralised and typed colour palette for the entire application.
 */

export const COLORS = {
  // Primary (fortiss blues)
  primary: '#004696',
  primary80: '#335C8F',
  primary60: '#6682C8',
  primary40: '#99AEF0',
  primary20: '#CCD9F7',

  // Secondary
  secondaryDark: '#13294B',
  secondaryLight: '#7FA2D5',

  // Highlight
  highlightYellow: '#FFCD1C',

  // UI mappings
  buttonBackground: '#004696',
  buttonText: '#FFFFFF',
  linkColor: '#335C8F',
  headerBackground: '#004696',
  statusBar: '#13294B',

  // Neutral
  white: '#FFFFFF',
  black: '#000000',
  gray57: '#75787B',

  // Legacy mappings (for compatibility with old code)
  blue: '#004696',
  blue_80: '#335C8F',
  blue_60: '#6682C8',
  blue_40: '#99AEF0',
  blue_20: '#CCD9F7',
  light_blue: '#E5ECF7', // For legacy use
  red: '#FF0000',
  green: '#10B981',
  orange: '#FFCD1C', // Alias of highlightYellow
};

export default COLORS;
