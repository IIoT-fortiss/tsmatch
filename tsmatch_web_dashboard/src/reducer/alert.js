/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 * Redux reducer for alert rules and fired alert history.
 */

const initialState = {
  rules: [],
  history: [],
};

const MAX_HISTORY = 200;

const alert = (state = initialState, action) => {
  switch (action.type) {
    case 'RESTORE_ALERT_STATE':
      return {
        rules: action.rules || [],
        history: action.history || [],
      };

    case 'ADD_ALERT_RULE':
      return { ...state, rules: [...state.rules, action.rule] };

    case 'REMOVE_ALERT_RULE':
      return { ...state, rules: state.rules.filter((r) => r.id !== action.ruleId) };

    case 'MUTE_ALERT_RULE':
      return {
        ...state,
        rules: state.rules.map((r) =>
          r.id === action.ruleId ? { ...r, muted: !r.muted } : r
        ),
      };

    case 'FIRE_ALERT':
      return {
        ...state,
        history: [action.entry, ...state.history].slice(0, MAX_HISTORY),
      };

    case 'ACKNOWLEDGE_ALERT':
      return {
        ...state,
        history: state.history.map((h) =>
          h.id === action.alertId ? { ...h, acknowledged: true } : h
        ),
      };

    case 'ACKNOWLEDGE_ALL_ALERTS':
      return {
        ...state,
        history: state.history.map((h) => ({ ...h, acknowledged: true })),
      };

    case 'CLEAR_ALERT_HISTORY':
      return { ...state, history: [] };

    default:
      return state;
  }
};

export default alert;
