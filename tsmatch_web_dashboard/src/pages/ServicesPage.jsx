/**
 * ServicesPage — create/delete monitoring service requests sent over MQTT.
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
} from 'lucide-react';
import Constants from '../constant/constants.js';
import MQTTClientService from '../service/MQTTClientService.js';
import { generateUUID } from '../utils/FormatUtils.js';

const FEATURE_SUGGESTIONS = [
  'Temperature',
  'Humidity',
  'CO2',
  'Pressure',
  'Light',
  'Sound',
  'Particulate',
  'Occupancy',
];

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

export default function ServicesPage() {
  const dispatch = useDispatch();
  const requestList = useSelector((state) => state.request.requestList);
  const connected = useSelector((state) => state.broker.connected);
  const routeLocation = useLocation();

  // Form state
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

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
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

  const filteredSuggestions = FEATURE_SUGGESTIONS.filter((s) =>
    s.toLowerCase().includes((form.featureOfInterest || '').toLowerCase())
  );

  return (
    <div className="page-container">
      {feedback && (
        <div className={'feedback-banner feedback-banner--' + feedback.type} onClick={() => setFeedback(null)}>
          {feedback.msg}
          <span className="feedback-close">×</span>
        </div>
      )}

      <div className="services-grid">
        {/* Create request form */}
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
            {/* Feature of Interest */}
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
                    <button
                      key={s}
                      type="button"
                      className="suggestion-item"
                      onMouseDown={() => selectSuggestion(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Location */}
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

            {/* Unit */}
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

            {/* Threshold */}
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

        {/* Active requests */}
        <div className="card">
          <div className="card-header">
            <Activity size={20} className="card-header-icon" />
            <h2 className="card-title">Active Requests</h2>
            <span className="count-badge">{requestList.length}</span>
          </div>

          {requestList.length === 0 ? (
            <div className="empty-state-small">
              <Activity size={32} className="empty-state-icon" />
              <p>No active requests yet.</p>
              <p className="text-muted">Submit a request using the form.</p>
            </div>
          ) : (
            <div className="request-list">
              {requestList.map((req) => (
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
                    {req.location && (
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
                        ≥ {req.threshold}
                      </span>
                    )}
                    {req.isExternal && (
                      <span className="request-meta-pill request-meta-pill--external">External</span>
                    )}
                  </div>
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
