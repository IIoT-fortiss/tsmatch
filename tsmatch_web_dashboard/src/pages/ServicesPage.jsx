/**
 * ServicesPage — create/delete monitoring service requests sent over MQTT.
 * Includes a natural-language intent panel that parses a free-text query into
 * Feature of Interest, Location, Unit of Measurement and optional Threshold.
 */

import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useLocation } from 'react-router-dom';
import {
  Plus,
  Trash2,
  Send,
  Clock,
  AlertTriangle,
  MapPin,
  Activity,
  ChevronDown,
  Sparkles,
  FileText,
} from 'lucide-react';
import Constants from '../constant/constants.js';
import MQTTClientService from '../service/MQTTClientService.js';
import { generateUUID } from '../utils/FormatUtils.js';

// ── NL parser ─────────────────────────────────────────────────────────────────

const FEATURE_KEYWORDS = {
  Temperature: ['temperature', 'temp', 'heat', 'warm', 'cold', 'thermal'],
  Humidity:    ['humidity', 'humid', 'moisture', 'damp'],
  CO2:         ['co2', 'carbon dioxide', 'carbon', 'dioxide', 'air quality'],
  Sound:       ['sound', 'noise', 'audio', 'decibel', 'db'],
  Particulate: ['particulate', 'dust', 'pm2', 'pm10', 'particle', 'pm'],
  Pressure:    ['pressure', 'barometric', 'atm', 'pascal'],
  Light:       ['light', 'lux', 'brightness', 'illumination', 'luminance'],
  Occupancy:   ['occupancy', 'presence', 'motion', 'people', 'person'],
};

const UNIT_DEFAULTS = {
  Temperature: '°C',
  Humidity:    '%',
  CO2:         'ppm',
  Sound:       'dB',
  Particulate: 'µg/m³',
  Pressure:    'hPa',
  Light:       'lux',
  Occupancy:   '',
};

const UNIT_OVERRIDES = {
  'celsius': '°C', '°c': '°C', 'centigrade': '°C',
  'fahrenheit': '°F', '°f': '°F',
  'kelvin': 'K',
  'percent': '%', 'percentage': '%',
  'ppm': 'ppm', 'ppb': 'ppb',
  'decibel': 'dB', 'decibels': 'dB',
  'hpa': 'hPa', 'pa': 'Pa', 'bar': 'bar',
  'lux': 'lux',
  'µg/m³': 'µg/m³', 'ug/m3': 'µg/m³',
};

const NL_EXAMPLES = [
  'Monitor temperature above 28°C in lab room A',
  'Humidity on floor 2',
  'CO2 concentration in the office, alert above 1000 ppm',
  'Sound level in Per-building',
  'Particulate matter below 25 µg/m³',
];

function parseNLRequest(text) {
  const lower = text.toLowerCase();

  // Feature of Interest
  let featureOfInterest = '';
  for (const [feat, keywords] of Object.entries(FEATURE_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) {
      featureOfInterest = feat;
      break;
    }
  }

  // Location — words after in/at/on/from, stopping at threshold keywords or sentence end
  const locMatch = text.match(
    /\b(?:in|at|on|from)\s+(?:the\s+)?([a-zA-Z0-9][a-zA-Z0-9 \-_]*?)(?:\?|$|,|\.|(?:\s+(?:above|below|greater|less|over|under|alert|notify|warn|threshold|if|when)))/i
  );
  const location = locMatch ? locMatch[1].trim() : '';

  // Unit of measurement — explicit override, otherwise default for feature
  let unitOfMeasurement = featureOfInterest ? UNIT_DEFAULTS[featureOfInterest] || '' : '';
  for (const [key, val] of Object.entries(UNIT_OVERRIDES)) {
    if (lower.includes(key)) { unitOfMeasurement = val; break; }
  }

  // Threshold — look for numeric value after comparison words
  const thresholdMatch =
    text.match(/(?:above|greater\s*than|more\s*than|over|>)\s*([0-9]+(?:\.[0-9]+)?)/i) ||
    text.match(/(?:below|less\s*than|under|<)\s*([0-9]+(?:\.[0-9]+)?)/i) ||
    text.match(/(?:threshold|alert(?:\s*(?:at|of|if|when|:))?|notify|warn(?:ing)?)\s*(?:of|at|:)?\s*([0-9]+(?:\.[0-9]+)?)/i);
  const threshold = thresholdMatch ? thresholdMatch[1] : '';

  return { featureOfInterest, location, unitOfMeasurement, threshold };
}

function generateDescription({ featureOfInterest, location, unitOfMeasurement, threshold }) {
  if (!featureOfInterest) return '';
  let desc = `Monitoring ${featureOfInterest}`;
  if (location) desc += ` at ${location}`;
  if (unitOfMeasurement) desc += ` (${unitOfMeasurement})`;
  if (threshold) desc += `. Threshold alert at ${threshold}${unitOfMeasurement ? ' ' + unitOfMeasurement : ''}`;
  desc += '.';
  return desc;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const FEATURE_SUGGESTIONS = Object.keys(FEATURE_KEYWORDS);

function formatRelativeTime(timestamp) {
  if (!timestamp) return 'Unknown';
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

function requestDescription(req) {
  return generateDescription({
    featureOfInterest: req.featureOfInterest || '',
    location: req.location || '',
    unitOfMeasurement: req.unitOfMeasurement || '',
    threshold: req.threshold !== undefined && req.threshold !== '' ? String(req.threshold) : '',
  });
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function ServicesPage() {
  const dispatch = useDispatch();
  const requestList = useSelector((state) => state.request.requestList);
  const connected = useSelector((state) => state.broker.connected);
  const routeLocation = useLocation();

  // NL intent state
  const [nlText, setNlText] = useState('');
  const [nlParsed, setNlParsed] = useState(null); // {featureOfInterest, location, unitOfMeasurement, threshold}

  // Manual form state (filled from NL parse or edited directly)
  const [form, setForm] = useState({
    featureOfInterest: '',
    location: '',
    unitOfMeasurement: '',
    threshold: '',
  });
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Pre-fill from Discover navigation
  useEffect(() => {
    const device = routeLocation.state?.device;
    if (device) {
      setForm((prev) => ({
        ...prev,
        featureOfInterest: device.name || prev.featureOfInterest,
        unitOfMeasurement: device.unit || prev.unitOfMeasurement,
      }));
    }
  }, [routeLocation.state]);

  function handleNLParse() {
    if (!nlText.trim()) return;
    const parsed = parseNLRequest(nlText);
    setNlParsed(parsed);
    setForm({
      featureOfInterest: parsed.featureOfInterest,
      location: parsed.location,
      unitOfMeasurement: parsed.unitOfMeasurement,
      threshold: parsed.threshold,
    });
  }

  function handleNLKeyDown(e) {
    if (e.key === 'Enter') { e.preventDefault(); handleNLParse(); }
  }

  function handleNLExampleClick(ex) {
    setNlText(ex);
    const parsed = parseNLRequest(ex);
    setNlParsed(parsed);
    setForm({
      featureOfInterest: parsed.featureOfInterest,
      location: parsed.location,
      unitOfMeasurement: parsed.unitOfMeasurement,
      threshold: parsed.threshold,
    });
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (nlParsed) setNlParsed(null); // manual edit clears NL preview
  }

  function selectSuggestion(s) {
    setForm((prev) => ({ ...prev, featureOfInterest: s }));
    setShowSuggestions(false);
  }

  function submitRequest(e) {
    e.preventDefault();
    if (!form.featureOfInterest) {
      setFeedback({ type: 'error', msg: 'Feature of Interest is required.' });
      return;
    }

    const uuid = generateUUID();
    const loc = (form.location || '')
      .split(' ')
      .map((w, i) => (i === 0 ? w : w.toLowerCase()))
      .join('-');

    const request = {
      uuid,
      featureOfInterest: form.featureOfInterest,
      QuantityKind: form.featureOfInterest,
      location: form.location,
      unitOfMeasurement: form.unitOfMeasurement,
      threshold: form.threshold ? parseFloat(form.threshold) : undefined,
      creatorId: Constants.constants.CREATOR_ID || 'WEB_DASHBOARD',
      timestamp: Date.now(),
      isExternal: false,
    };

    const mqttMsg = {
      QuantityKind: form.featureOfInterest,
      featureOfInterest: form.featureOfInterest,
      unitOfMeasurement: form.unitOfMeasurement,
      threshold: form.threshold ? parseFloat(form.threshold) : undefined,
      creatorId: Constants.constants.CREATOR_ID || 'WEB_DASHBOARD',
      location: loc,
      uuid,
      timestamp: Date.now(),
    };

    setSubmitting(true);
    const sent = MQTTClientService.send(
      Constants.constants.OBSERVATION_REQUEST_TOPIC,
      JSON.stringify(mqttMsg)
    );
    dispatch({ type: 'ADD_REQUEST', request });

    setTimeout(() => {
      setSubmitting(false);
      if (sent) {
        setFeedback({ type: 'success', msg: `Request "${form.featureOfInterest}" sent successfully!` });
      } else {
        setFeedback({ type: 'warning', msg: 'Request saved locally but could not be sent (not connected).' });
      }
      setForm({ featureOfInterest: '', location: '', unitOfMeasurement: '', threshold: '' });
      setNlText('');
      setNlParsed(null);
    }, 500);
  }

  function deleteRequest(request) {
    setDeletingId(request.uuid);
    MQTTClientService.markDeleted(request.uuid);
    if (Constants.constants.DELETE_REQUEST_TOPIC) {
      MQTTClientService.send(Constants.constants.DELETE_REQUEST_TOPIC, JSON.stringify({ uuid: request.uuid }));
    }
    dispatch({ type: 'REMOVE_REQUEST', request });
    dispatch({ type: 'REMOVE_REQUEST_FROM_RESPONSE', requestId: request.uuid });
    dispatch({ type: 'REMOVE_REQUEST_OBSERVATIONS', requestId: request.uuid });
    setTimeout(() => setDeletingId(null), 300);
  }

  const userRequests = requestList.filter((req) => !req.isExternal);

  const filteredSuggestions = FEATURE_SUGGESTIONS.filter((s) =>
    s.toLowerCase().includes((form.featureOfInterest || '').toLowerCase())
  );

  const nlDescription = nlParsed ? generateDescription(nlParsed) : '';

  return (
    <div className="page-container">
      {feedback && (
        <div className={'feedback-banner feedback-banner--' + feedback.type} onClick={() => setFeedback(null)}>
          {feedback.msg}
          <span className="feedback-close">×</span>
        </div>
      )}

      <div className="services-grid">
        {/* ── Create request form ── */}
        <div className="card">
          <div className="card-header">
            <Plus size={20} className="card-header-icon" />
            <h2 className="card-title">New Service Request</h2>
          </div>

          {!connected && (
            <div className="alert alert-warning">
              <AlertTriangle size={16} />
              Not connected — request will be saved locally only.
            </div>
          )}

          <form onSubmit={submitRequest} className="service-form">

            {/* ── NL Intent section ── */}
            <div className="nl-intent-section">
              <label className="form-label nl-intent-label">
                <Sparkles size={13} />
                Describe your monitoring intent
              </label>
              <div className="nl-intent-row">
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. monitor temperature above 28°C in lab room A"
                  value={nlText}
                  onChange={(e) => { setNlText(e.target.value); setNlParsed(null); }}
                  onKeyDown={handleNLKeyDown}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm nl-parse-btn"
                  onClick={handleNLParse}
                  disabled={!nlText.trim()}
                >
                  Parse
                </button>
              </div>

              {/* Example chips */}
              <div className="nl-examples">
                {NL_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className="nl-example-chip"
                    onClick={() => handleNLExampleClick(ex)}
                  >
                    {ex}
                  </button>
                ))}
              </div>

              {/* NL preview */}
              {nlParsed && (
                <div className="nl-preview">
                  <div className="nl-preview-label">
                    <Sparkles size={10} />
                    Interpreted as
                  </div>
                  <div className="nl-preview-fields">
                    {nlParsed.featureOfInterest && (
                      <span className="nl-preview-field nl-preview-field--ok">
                        <span className="nl-preview-field-key">Feature</span>
                        <span className="nl-preview-field-val">{nlParsed.featureOfInterest}</span>
                      </span>
                    )}
                    {nlParsed.location && (
                      <span className="nl-preview-field nl-preview-field--ok">
                        <span className="nl-preview-field-key">Location</span>
                        <span className="nl-preview-field-val">{nlParsed.location}</span>
                      </span>
                    )}
                    {nlParsed.unitOfMeasurement && (
                      <span className="nl-preview-field nl-preview-field--ok">
                        <span className="nl-preview-field-key">Unit</span>
                        <span className="nl-preview-field-val">{nlParsed.unitOfMeasurement}</span>
                      </span>
                    )}
                    {nlParsed.threshold && (
                      <span className="nl-preview-field nl-preview-field--ok">
                        <span className="nl-preview-field-key">Threshold</span>
                        <span className="nl-preview-field-val">{nlParsed.threshold}</span>
                      </span>
                    )}
                    {!nlParsed.featureOfInterest && (
                      <span className="nl-preview-field nl-preview-field--missing">
                        <span className="nl-preview-field-key">Feature</span>
                        <span className="nl-preview-field-val">not recognised</span>
                      </span>
                    )}
                  </div>
                  {nlDescription && (
                    <p className="nl-preview-desc">
                      <FileText size={11} />
                      {nlDescription}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="nl-divider">
              <span>or fill manually</span>
            </div>

            {/* ── Manual fields ── */}
            <div className="form-group" style={{ position: 'relative' }}>
              <label htmlFor="featureOfInterest" className="form-label">
                Feature of Interest <span className="required">*</span>
              </label>
              <div className="input-with-toggle">
                <input
                  id="featureOfInterest"
                  name="featureOfInterest"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Temperature"
                  value={form.featureOfInterest}
                  onChange={handleChange}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="input-toggle-btn"
                  onMouseDown={(e) => { e.preventDefault(); setShowSuggestions((s) => !s); }}
                >
                  <ChevronDown size={14} />
                </button>
              </div>
              {showSuggestions && filteredSuggestions.length > 0 && (
                <div className="suggestions-dropdown">
                  {filteredSuggestions.map((s) => (
                    <button key={s} type="button" className="suggestion-item" onMouseDown={() => selectSuggestion(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="location" className="form-label">
                <MapPin size={13} style={{ display: 'inline', marginRight: 4 }} />
                Location
              </label>
              <input
                id="location"
                name="location"
                type="text"
                className="form-input"
                placeholder="e.g. Per-floor, Per-building, FIT-IoT"
                value={form.location}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="unitOfMeasurement" className="form-label">Unit of Measurement</label>
              <input
                id="unitOfMeasurement"
                name="unitOfMeasurement"
                type="text"
                className="form-input"
                placeholder="e.g. °C, %, ppm"
                value={form.unitOfMeasurement}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="threshold" className="form-label">Threshold (optional)</label>
              <input
                id="threshold"
                name="threshold"
                type="number"
                className="form-input"
                placeholder="Alert threshold value"
                value={form.threshold}
                onChange={handleChange}
                step="0.1"
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              <Send size={16} />
              {submitting ? 'Sending…' : 'Submit Request'}
            </button>
          </form>
        </div>

        {/* ── Active requests ── */}
        <div className="card">
          <div className="card-header">
            <Activity size={20} className="card-header-icon" />
            <h2 className="card-title">Active Requests</h2>
            <span className="count-badge">{userRequests.length}</span>
          </div>

          {userRequests.length === 0 ? (
            <div className="empty-state-small">
              <Activity size={32} className="empty-state-icon" />
              <p>No active requests yet.</p>
              <p className="text-muted">Submit a request using the form.</p>
            </div>
          ) : (
            <div className="request-list">
              {userRequests.map((req) => (
                <div
                  key={req.uuid}
                  className={'request-item' + (deletingId === req.uuid ? ' request-item--deleting' : '')}
                >
                  <div className="request-item-header">
                    <span className="request-item-type">
                      <Activity size={14} />
                      {req.featureOfInterest || 'Unknown'}
                    </span>
                    <button
                      className="btn-icon btn-icon-danger"
                      onClick={() => deleteRequest(req)}
                      title="Delete request"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div className="request-item-meta">
                    {req.location && typeof req.location === 'string' && (
                      <span className="request-meta-pill">
                        <MapPin size={11} />
                        {req.location}
                      </span>
                    )}
                    {req.unitOfMeasurement && (
                      <span className="request-meta-pill">{req.unitOfMeasurement}</span>
                    )}
                    {req.threshold !== undefined && req.threshold !== '' && (
                      <span className="request-meta-pill">
                        <AlertTriangle size={11} />
                        threshold {req.threshold}
                      </span>
                    )}
                    {req.isExternal && (
                      <span className="request-meta-pill request-meta-pill--external">External</span>
                    )}
                  </div>
                  {requestDescription(req) && (
                    <p className="request-item-description">
                      <FileText size={10} />
                      {requestDescription(req)}
                    </p>
                  )}
                  <div className="request-item-footer">
                    <span className="request-item-time">
                      <Clock size={11} />
                      {formatRelativeTime(req.timestamp)}
                    </span>
                    <span className="request-item-uuid">{req.uuid?.slice(0, 8)}…</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
