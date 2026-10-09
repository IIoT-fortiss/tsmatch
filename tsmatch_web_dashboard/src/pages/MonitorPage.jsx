/**
 * MonitorPage — real-time sensor card per request (current/min/max + recharts line chart).
 */

import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import {
  Activity,
  RefreshCw,
  BarChart2,
  Thermometer,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Cpu,
  Loader,
} from 'lucide-react';
import useObservations from '../hooks/useObservations.js';
import SensorChart from '../components/SensorChart.jsx';
import MQTTClientService from '../service/MQTTClientService.js';

const SORT_OPTIONS = [
  { value: 'lastUpdated', label: 'Last Updated' },
  { value: 'type', label: 'Type' },
  { value: 'alphabetical', label: 'Alphabetical' },
  { value: 'newest', label: 'Newest' },
];

const TIME_RANGE_OPTIONS = [
  { value: 'hour', label: '1h' },
  { value: 'day', label: '24h' },
  { value: 'week', label: '7d' },
  { value: 'all', label: 'All' },
];

function SensorCard({ obs, visibleGraphs, toggleGraph, getVisibleDataPoints, timeRanges, changeTimeRange }) {
  const isChartVisible = visibleGraphs[obs.key] !== false;
  const { values, timestamps } = getVisibleDataPoints(obs.key);
  const currentTimeRange = timeRanges[obs.key] || 'day';
  const deviceList = useSelector((state) => state.device.deviceList);

  return (
    <div className="sensor-card">
      <div className="sensor-card-header">
        <div className="sensor-card-title-row">
          <div className="sensor-card-icon">
            <Thermometer size={18} />
          </div>
          <div>
            <h3 className="sensor-card-title">{obs.title}</h3>
            <p className="sensor-card-location">{obs.fullLocation}</p>
          </div>
        </div>
        {!obs.isWaiting && (
          <button
            className="btn-icon"
            onClick={() => toggleGraph(obs.key)}
            title={isChartVisible ? 'Hide chart' : 'Show chart'}
          >
            <BarChart2 size={16} />
            {isChartVisible ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        )}
      </div>

      {obs.isWaiting ? (
        <div className="sensor-waiting">
          <Loader size={18} className="spin sensor-waiting-icon" />
          <p className="sensor-waiting-text">Waiting for sensor data…</p>
          <p className="sensor-waiting-note">The engine is searching for matching sensors.</p>
        </div>
      ) : (
        <>
          {/* Current / Min / Max */}
          <div className="sensor-stats">
            <div className="sensor-stat sensor-stat--current">
              <div className="sensor-stat-label">Current</div>
              <div className="sensor-stat-value">
                {typeof obs.currently === 'number' ? obs.currently.toFixed(2) : obs.currently}
                <span className="sensor-stat-unit">{obs.unit}</span>
              </div>
            </div>
            <div className="sensor-stat sensor-stat--min">
              <div className="sensor-stat-label">
                <ArrowDown size={12} /> Min
              </div>
              <div className="sensor-stat-value sensor-stat-value--small">
                {obs.min}
                <span className="sensor-stat-unit">{obs.unit}</span>
              </div>
            </div>
            <div className="sensor-stat sensor-stat--max">
              <div className="sensor-stat-label">
                <ArrowUp size={12} /> Max
              </div>
              <div className="sensor-stat-value sensor-stat-value--small">
                {obs.max}
                <span className="sensor-stat-unit">{obs.unit}</span>
              </div>
            </div>
          </div>

          {/* Chart */}
          {isChartVisible && (
            <div className="sensor-chart-section">
              <div className="sensor-chart-meta-row">
                <span className="sensor-chart-feature-label">{obs.sensorType}</span>
                <span className="sensor-chart-sensor-count">
                  <Cpu size={11} />
                  {obs.sensorCount} sensor{obs.sensorCount !== 1 ? 's' : ''}
                </span>
              </div>
              {obs.sensorCount > 1 && obs.sensorIds && obs.sensorIds.length > 0 && (
                <div className="sensor-list-section">
                  <div className="sensor-list-label">Contributing sensors</div>
                  <ul className="sensor-list">
                    {obs.sensorIds.map((id) => {
                      const device = deviceList.find((d) => d.objectId === id);
                      const label = device
                        ? (device.thing || device.name)
                        : id.split(':').filter(Boolean).slice(-2, -1)[0] || id.slice(0, 20);
                      return (
                        <li key={id} className="sensor-list-item">
                          <Cpu size={10} />
                          {label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              <div className="time-range-selector">
                {TIME_RANGE_OPTIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    className={'time-range-btn' + (currentTimeRange === value ? ' time-range-btn--active' : '')}
                    onClick={() => changeTimeRange(obs.key, value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <SensorChart values={values} timestamps={timestamps} unit={obs.unit} />
            </div>
          )}

          <div className="sensor-card-footer">
            <span className="sensor-card-meta">
              <Cpu size={11} />
              {obs.sensorCount} sensor{obs.sensorCount !== 1 ? 's' : ''}
            </span>
            <span className="sensor-card-meta">
              Updated {new Date(obs.lastUpdate).toLocaleTimeString()}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export default function MonitorPage() {
  const observationList = useSelector((state) => state.observation.observationList);
  const requestList = useSelector((state) =>
    state.request.requestList.filter((req) => !req.isExternal)
  );

  const {
    observations,
    loading,
    visibleGraphs,
    timeRanges,
    sortMethod,
    toggleGraph,
    changeTimeRange,
    changeSortMethod,
    getVisibleDataPoints,
    refreshData,
  } = useObservations(observationList, requestList);

  const [refreshing, setRefreshing] = useState(false);

  function handleRefresh() {
    setRefreshing(true);
    MQTTClientService.rediscoverSensors();
    refreshData();
    setTimeout(() => setRefreshing(false), 1500);
  }

  return (
    <div className="page-container">
      {/* Monitor toolbar */}
      <div className="monitor-toolbar">
        <div className="monitor-toolbar-left">
          <Activity size={18} />
          <span>{observations.length} active observation{observations.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="monitor-toolbar-right">
          <select
            className="sort-select"
            value={sortMethod}
            onChange={(e) => changeSortMethod(e.target.value)}
          >
            {SORT_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <button
            className={'btn btn-outline btn-sm' + (refreshing ? ' btn-loading' : '')}
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading observations…</p>
        </div>
      )}

      {/* Empty state */}
      {!loading && observations.length === 0 && (
        <div className="empty-state">
          <Activity size={48} className="empty-state-icon" />
          <h3 className="empty-state-title">No data yet</h3>
          <p className="empty-state-text">
            {requestList.length === 0
              ? 'Go to Services to create a monitoring request first.'
              : 'Waiting for sensor data from the broker…'}
          </p>
          <button className="btn btn-primary" onClick={handleRefresh}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>
      )}

      {/* Sensor cards grid */}
      {!loading && observations.length > 0 && (
        <div className="monitor-grid">
          {observations.map((obs) => (
            <SensorCard
              key={obs.key}
              obs={obs}
              visibleGraphs={visibleGraphs}
              toggleGraph={toggleGraph}
              getVisibleDataPoints={getVisibleDataPoints}
              timeRanges={timeRanges}
              changeTimeRange={changeTimeRange}
            />
          ))}
        </div>
      )}
    </div>
  );
}
