/**
 * AskPage — natural-language quick-request interface.
 * Type a query, parse it into Feature/Location/Unit, submit a service
 * request to the broker, and see the live reading as it arrives.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import {
  MessageSquare,
  Send,
  RotateCcw,
  Activity,
  AlertTriangle,
  MapPin,
  Cpu,
  Clock,
} from 'lucide-react';
import Constants from '../constant/constants.js';
import MQTTClientService from '../service/MQTTClientService.js';
import { generateUUID } from '../utils/FormatUtils.js';

const EXAMPLES = [
  'Temperature in lab room A',
  'What is the CO2 level here?',
  'Monitor humidity on floor 2',
  'Check sound in the office',
  'Show pressure readings',
];

const FEATURE_KEYWORDS = {
  Temperature: ['temperature', 'temp', 'heat', 'warm', 'cold'],
  Humidity: ['humidity', 'humid', 'moisture'],
  CO2: ['co2', 'carbon', 'dioxide'],
  Sound: ['sound', 'noise', 'audio', 'decibel'],
  Particulate: ['particulate', 'dust', 'pm2', 'pm10', 'pm'],
  Pressure: ['pressure', 'barometric', 'atm'],
  Light: ['light', 'lux', 'brightness', 'illumination'],
  Occupancy: ['occupancy', 'presence', 'motion', 'people'],
};

const UNIT_DEFAULTS = {
  Temperature: '°C',
  Humidity: '%',
  CO2: 'ppm',
  Sound: 'dB',
  Particulate: 'µg/m³',
  Pressure: 'hPa',
  Light: 'lux',
  Occupancy: '',
};

function parseQuery(query) {
  const lower = query.toLowerCase();

  let feature = '';
  for (const [feat, keywords] of Object.entries(FEATURE_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      feature = feat;
      break;
    }
  }

  const locationMatch = query.match(
    /\b(?:in|at|on|from)\s+(?:the\s+)?([a-zA-Z0-9][a-zA-Z0-9 \-_]*?)(?:\?|$|,|\.)/i
  );
  const location = locationMatch ? locationMatch[1].trim() : '';

  const unit = feature ? UNIT_DEFAULTS[feature] || '' : '';

  return { feature, location, unit };
}

function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString();
}

export default function AskPage() {
  const dispatch = useDispatch();
  const connected = useSelector((state) => state.broker.connected);
  const observationList = useSelector((state) => state.observation.observationList);

  const [query, setQuery] = useState('');
  const [fields, setFields] = useState({ feature: '', location: '', unit: '' });
  const [parsed, setParsed] = useState(false);
  const [activeRequestId, setActiveRequestId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Find the latest observation for the active request
  const liveObs = activeRequestId
    ? [...observationList]
        .filter((o) => o.requestId === activeRequestId)
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0]
    : null;

  const liveValue =
    liveObs != null
      ? typeof liveObs.value === 'number'
        ? liveObs.value
        : typeof liveObs.results === 'number'
        ? liveObs.results
        : null
      : null;

  const prevRequestId = useRef(null);

  // Clean up previous request from Redux when submitting a new one
  useEffect(() => {
    if (prevRequestId.current && prevRequestId.current !== activeRequestId) {
      dispatch({ type: 'REMOVE_REQUEST_OBSERVATIONS', requestId: prevRequestId.current });
    }
    prevRequestId.current = activeRequestId;
  }, [activeRequestId, dispatch]);

  function handleParse() {
    if (!query.trim()) return;
    const result = parseQuery(query);
    setFields(result);
    setParsed(true);
  }

  function handleExampleClick(ex) {
    setQuery(ex);
    const result = parseQuery(ex);
    setFields(result);
    setParsed(true);
  }

  function handleFieldChange(e) {
    const { name, value } = e.target;
    setFields((prev) => ({ ...prev, [name]: value }));
  }

  function handleClear() {
    setQuery('');
    setFields({ feature: '', location: '', unit: '' });
    setParsed(false);
    setActiveRequestId(null);
    setFeedback(null);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!fields.feature) {
      setFeedback({ type: 'error', msg: 'Feature of Interest is required.' });
      return;
    }

    const uuid = generateUUID();
    const loc = (fields.location || '')
      .split(' ')
      .map((w, i) => (i === 0 ? w : w.toLowerCase()))
      .join('-');

    const request = {
      uuid,
      featureOfInterest: fields.feature,
      QuantityKind: fields.feature,
      location: fields.location,
      unitOfMeasurement: fields.unit,
      creatorId: Constants.constants.CREATOR_ID || 'WEB_DASHBOARD',
      timestamp: Date.now(),
      isExternal: false,
    };

    const mqttMsg = {
      QuantityKind: fields.feature,
      featureOfInterest: fields.feature,
      unitOfMeasurement: fields.unit,
      creatorId: Constants.constants.CREATOR_ID || 'WEB_DASHBOARD',
      location: loc,
      uuid,
      timestamp: Date.now(),
    };

    setSubmitting(true);
    dispatch({ type: 'ADD_REQUEST', request });
    const sent = MQTTClientService.send(
      Constants.constants.OBSERVATION_REQUEST_TOPIC,
      JSON.stringify(mqttMsg)
    );

    setTimeout(() => {
      setSubmitting(false);
      setActiveRequestId(uuid);
      if (sent) {
        setFeedback({ type: 'success', msg: `Listening for ${fields.feature} data…` });
      } else {
        setFeedback({ type: 'warning', msg: 'Request saved locally — broker not connected.' });
      }
    }, 400);
  }

  const hasResult = liveValue !== null && liveValue !== undefined;

  return (
    <div className="page-container">
      <div className="ask-page">

        {/* ── Input card ── */}
        <div className="card ask-card">
          <div className="card-header">
            <MessageSquare size={20} className="card-header-icon" />
            <h2 className="card-title">Do a Request</h2>
            {!connected && (
              <span className="ask-warn">
                <AlertTriangle size={13} />
                Not connected
              </span>
            )}
          </div>

          {feedback && (
            <div
              className={'feedback-banner feedback-banner--' + feedback.type}
              onClick={() => setFeedback(null)}
            >
              {feedback.msg}
              <span className="feedback-close">×</span>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {/* NL textarea */}
            <div className="ask-textarea-wrap">
              <textarea
                className="ask-textarea"
                rows={2}
                placeholder="e.g. What is the temperature in room B? or Monitor CO2 on floor 3"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setParsed(false); }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm ask-parse-btn"
                onClick={handleParse}
                disabled={!query.trim()}
              >
                Parse
              </button>
            </div>

            {/* Example chips */}
            <div className="ask-examples" style={{ marginBottom: 20 }}>
              <span className="ask-examples-label">Try:</span>
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="ask-example-chip"
                  onClick={() => handleExampleClick(ex)}
                >
                  {ex}
                </button>
              ))}
            </div>

            {/* Parsed / manual fields */}
            <div className="ask-fields">
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">
                  Feature of Interest <span className="required">*</span>
                </label>
                <input
                  name="feature"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Temperature"
                  value={fields.feature}
                  onChange={handleFieldChange}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">
                  <MapPin size={12} style={{ display: 'inline', marginRight: 3 }} />
                  Location
                </label>
                <input
                  name="location"
                  type="text"
                  className="form-input"
                  placeholder="e.g. room-b, floor-3"
                  value={fields.location}
                  onChange={handleFieldChange}
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Unit</label>
                <input
                  name="unit"
                  type="text"
                  className="form-input"
                  placeholder="e.g. °C, %, ppm"
                  value={fields.unit}
                  onChange={handleFieldChange}
                />
              </div>
            </div>

            <div className="ask-actions">
              <button type="button" className="btn btn-outline btn-sm" onClick={handleClear}>
                <RotateCcw size={14} />
                Clear
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting || !fields.feature}
              >
                <Send size={15} />
                {submitting ? 'Sending…' : 'Ask'}
              </button>
            </div>
          </form>
        </div>

        {/* ── Result card ── */}
        {activeRequestId && (
          <div className={'card ask-result-card' + (hasResult ? ' ask-result-card--live' : '')}>
            <div className="card-header">
              <Activity
                size={20}
                className={'card-header-icon' + (hasResult ? ' ask-icon--live' : '')}
              />
              <h2 className="card-title">Live Reading</h2>
              {hasResult && <span className="ask-live-badge">LIVE</span>}
            </div>

            {!hasResult ? (
              <div className="sensor-waiting">
                <div className="spinner" />
                <p className="sensor-waiting-text">Waiting for sensor data…</p>
                <p className="sensor-waiting-note">
                  The matchmaking engine is searching for {fields.feature || 'sensor'} data.
                </p>
              </div>
            ) : (
              <div className="ask-result">
                <div className="ask-result-value">
                  {liveValue.toFixed(2)}
                  <span className="ask-result-unit">{fields.unit}</span>
                </div>

                <div className="ask-result-meta">
                  {fields.feature && (
                    <span className="ask-result-meta-item">
                      <Activity size={12} />
                      {fields.feature}
                    </span>
                  )}
                  {(liveObs.location || fields.location) && (
                    <span className="ask-result-meta-item">
                      <MapPin size={12} />
                      {liveObs.location || fields.location}
                    </span>
                  )}
                  {liveObs.sensorCount > 0 && (
                    <span className="ask-result-meta-item">
                      <Cpu size={12} />
                      {liveObs.sensorCount} sensor{liveObs.sensorCount !== 1 ? 's' : ''}
                    </span>
                  )}
                  {liveObs.timestamp && (
                    <span className="ask-result-meta-item ask-result-meta-time">
                      <Clock size={12} />
                      {formatTime(liveObs.timestamp)}
                    </span>
                  )}
                </div>

                {!connected && (
                  <p className="ask-result-note">
                    Showing cached data — broker disconnected.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
