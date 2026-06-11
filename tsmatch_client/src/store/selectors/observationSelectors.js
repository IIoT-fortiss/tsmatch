/**
 * Copyright (C) 2021–2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 4.0
 * Description: Redux selectors for observation data.
 */

export const selectObservationList = (state) => state.observation?.observationList || [];
export const selectLatestObservation = (state) => {
  const list = state.observation?.observationList || [];
  return list.length > 0 ? list[list.length - 1] : null;
};
export const selectObservationsByRequestId = (state, requestId) =>
  (state.observation?.observationList || []).filter(o => o.requestId === requestId);
