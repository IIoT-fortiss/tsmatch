/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Formatting utilities for numeric and display values.
 */

/**
 * Format a numeric value to at most 2 decimal places.
 * Returns '—' for null/undefined/NaN inputs.
 *
 * @param {number|string|null|undefined} value
 * @param {number} decimals
 * @returns {string}
 */
export const formatDecimal = (value, decimals = 2) => {
  if (value == null) { return '—'; }
  const num = parseFloat(value);
  if (isNaN(num)) { return '—'; }
  return num % 1 === 0 ? String(num) : num.toFixed(decimals);
};
