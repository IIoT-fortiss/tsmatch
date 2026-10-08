/**
 * SensorChart — Recharts line chart for sensor time-series data.
 * Props:
 *   values     {number[]}  — sensor readings
 *   timestamps {number[]}  — Unix ms timestamps
 *   unit       {string}    — unit label shown on Y-axis
 */

import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

const BLUE = '#004696';

function formatHHMM(timestamp) {
  if (!timestamp) return '';
  const d = new Date(timestamp);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function CustomTooltip({ active, payload, label, unit }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="sensor-chart-tooltip">
      <p className="sensor-chart-tooltip-time">{formatHHMM(label)}</p>
      <p className="sensor-chart-tooltip-value">
        {payload[0].value != null ? Number(payload[0].value).toFixed(2) : '—'} {unit}
      </p>
    </div>
  );
}

export default function SensorChart({ values = [], timestamps = [], unit = '' }) {
  const data = values.map((v, i) => ({
    time: timestamps[i] || Date.now(),
    value: typeof v === 'number' && !isNaN(v) ? v : null,
  }));

  if (data.length === 0) {
    return (
      <div className="sensor-chart-empty">No data yet</div>
    );
  }

  const numericVals = data.map((d) => d.value).filter((v) => v !== null);
  const minVal = numericVals.length ? Math.min(...numericVals) : 0;
  const maxVal = numericVals.length ? Math.max(...numericVals) : 1;
  const range = maxVal - minVal;
  const pad = range < 0.01 ? 1 : range * 0.15;
  const yDomain = [
    parseFloat((minVal - pad).toFixed(2)),
    parseFloat((maxVal + pad).toFixed(2)),
  ];

  return (
    <div className="sensor-chart-container">
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="time"
            tickFormatter={formatHHMM}
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#cbd5e1' }}
            minTickGap={30}
          />
          <YAxis
            domain={yDomain}
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickLine={false}
            axisLine={{ stroke: '#cbd5e1' }}
            label={unit ? { value: unit, angle: -90, position: 'insideLeft', offset: 10, style: { fontSize: 11, fill: '#94a3b8' } } : undefined}
            width={unit ? 48 : 36}
          />
          <Tooltip content={<CustomTooltip unit={unit} />} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={BLUE}
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4, fill: BLUE }}
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
