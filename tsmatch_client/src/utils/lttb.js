/**
 * Copyright (C) 2025 fortiss GmbH
 * SPDX-License-Identifier: MIT
 *
 * @author Ricardo da Costa Lima – dacostalima@fortiss.org
 * @version 1.0
 *
 * Implements the Largest Triangle Three Buckets (LTTB) algorithm for downsampling
 * large time-series datasets while preserving visual characteristics.
 */

export function lttb(pts, threshold) {
  const len = pts.length;
  if (threshold >= len || threshold === 0) return pts;
  const sampled = [];
  const every = (len - 2) / (threshold - 2);
  let a = 0;
  sampled.push(pts[a]);

  for (let i = 0; i < threshold - 2; i++) {
    const avgStart = Math.floor((i + 1) * every) + 1;
    const avgEnd   = Math.floor((i + 2) * every) + 1;
    let avgX = 0, avgY = 0, avgLen = avgEnd - avgStart;
    for (let j = avgStart; j < avgEnd; j++) {
      avgX += pts[j].x;
      avgY += pts[j].y;
    }
    avgX /= avgLen;
    avgY /= avgLen;

    const rangeOff  = Math.floor(i * every) + 1;
    const rangeTo   = Math.floor((i + 1) * every) + 1;
    const pointAX   = pts[a].x;
    const pointAY   = pts[a].y;

    let maxArea = -1, nextA = rangeOff;
    for (let j = rangeOff; j < rangeTo; j++) {
      const area = Math.abs(
        (pointAX - avgX) * (pts[j].y - pointAY) -
        (pointAX - pts[j].x) * (avgY - pointAY)
      ) * 0.5;
      if (area > maxArea) {
        maxArea = area;
        nextA = j;
      }
    }
    sampled.push(pts[nextA]);
    a = nextA;
  }

  sampled.push(pts[len - 1]);
  return sampled;
}
