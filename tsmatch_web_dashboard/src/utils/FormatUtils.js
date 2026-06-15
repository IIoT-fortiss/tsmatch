/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Formatting utilities for numeric and display values.
 */

/**
 * Format a numeric value to at most 2 decimal places.
 * Returns '—' for null/undefined/NaN inputs.
 *
 * @param {number|string|null|undefined} value
 * @param {number} decimals
 * @returns {string}
 */
/**
 * UUID v4 that works on HTTP (no secure context needed).
 * crypto.randomUUID() requires HTTPS; crypto.getRandomValues() does not.
 */
export function generateUUID() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => {
    const n = Number(c);
    return (n ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (n / 4)))).toString(16);
  });
}

export const formatDecimal = (value, decimals = 2) => {
  if (value == null) { return '—'; }
  const num = parseFloat(value);
  if (isNaN(num)) { return '—'; }
  return num % 1 === 0 ? String(num) : num.toFixed(decimals);
};
