/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Redux selectors for observation data.
 */

import { createSelector } from 'reselect';

const EMPTY_ARR = [];

const _observationList = state => state.observation?.observationList;

export const selectObservationList = createSelector(_observationList, list => list ?? EMPTY_ARR);

export const selectLatestObservation = createSelector(
  _observationList,
  list => {
    if (!list || list.length === 0) return null;
    return list[list.length - 1];
  },
);

export const selectObservationsByRequestId = createSelector(
  _observationList,
  (_, requestId) => requestId,
  (list, requestId) => (list ?? EMPTY_ARR).filter(o => o.requestId === requestId),
);
