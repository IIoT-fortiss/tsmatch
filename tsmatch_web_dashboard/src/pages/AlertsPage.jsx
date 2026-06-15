/**
 * AlertsPage — define alert rules (NL or manual) and view fired alert history.
 */

import React, { useState } from 'react';
import { generateUUID } from '../utils/FormatUtils.js';
import { useSelector, useDispatch } from 'react-redux';
import {
  Bell,
  Plus,
  Trash2,
  VolumeX,
  Volume2,
  CheckCheck,
  XCircle,
  AlertTriangle,
  Info,
  Zap,
  Clock,
  MapPin,
  Activity,
  Check,
} from 'lucide-react';

// ── NL parsing helpers ──────────────────────────────────────────────────────

const FEATURE_KEYWORDS = {
  Temperature: ['temperature', 'temp', 'heat'],
  Humidity: ['humidity', 'humid', 'moisture'],
  CO2: ['co2', 'carbon', 'dioxide'],
  Sound: ['sound', 'noise', 'audio'],
  Particulate: ['particulate', 'dust', 'pm'],
  Pressure: ['pressure', 'barometric'],
  Light: ['light', 'lux', 'brightness'],
  Occupancy: ['occupancy', 'presence', 'motion'],
};

const NL_EXAMPLES = [
  'Alert if temperature is above 30°C',
  'Notify when CO2 exceeds 1000 ppm',
  'Warn if humidity drops below 25%',
  'Critical alert when sound exceeds 80 dB',
];

function parseAlertQuery(query) {
  const q = query.toLowerCase();

  let feature = '';
  for (const [feat, keywords] of Object.entries(FEATURE_KEYWORDS)) {
    if (keywords.some((kw) => q.includes(kw))) {
      feature = feat;
      break;
    }
  }

  let condition = 'above';
  if (/below|under|less than|drops below|falls below/.test(q)) condition = 'below';
  else if (/equals?|is exactly/.test(q)) condition = 'equal';

  const numMatch = query.match(/[-+]?[0-9]*\.?[0-9]+/);
  const threshold = numMatch ? parseFloat(numMatch[0]) : '';

  let severity = 'warning';
  if (/critical|danger|emergency|urgent/.test(q)) severity = 'critical';
  else if (/info|notice/.test(q)) severity = 'info';

  return { feature, condition, threshold: threshold === '' ? '' : threshold, severity };
}

// ── Small helpers ───────────────────────────────────────────────────────────

function SeverityIcon({ severity, size = 14 }) {
  if (severity === 'critical') return <Zap size={size} className="alert-sev-icon alert-sev-icon--critical" />;
  if (severity === 'warning')  return <AlertTriangle size={size} className="alert-sev-icon alert-sev-icon--warning" />;
  return <Info size={size} className="alert-sev-icon alert-sev-icon--info" />;
}

function formatTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - ts;
  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return new Date(ts).toLocaleDateString();
}

// ── Main component ──────────────────────────────────────────────────────────

export default function AlertsPage() {
  const dispatch = useDispatch();
  const rules = useSelector((state) => state.alert?.rules || []);
  const history = useSelector((state) => state.alert?.history || []);

  // NL input state
  const [nlQuery, setNlQuery] = useState('');
  const [nlParsed, setNlParsed] = useState(null);

  // Manual form fields
  const [form, setForm] = useState({
    feature: '',
    condition: 'above',
    threshold: '',
    severity: 'warning',
  });
  const [feedback, setFeedback] = useState(null);

  // History filters
  const [filter, setFilter] = useState('all'); // all | unacked | critical | warning

  // ── NL parse ───────────────────────────────────────────────────────────────
  function handleNlParse() {
    if (!nlQuery.trim()) return;
    const parsed = parseAlertQuery(nlQuery);
    setNlParsed(parsed);
    setForm({
      feature: parsed.feature,
      condition: parsed.condition,
      threshold: parsed.threshold,
      severity: parsed.severity,
    });
  }

  function handleNlExample(ex) {
    setNlQuery(ex);
    const parsed = parseAlertQuery(ex);
    setNlParsed(parsed);
    setForm({
      feature: parsed.feature,
      condition: parsed.condition,
      threshold: parsed.threshold,
      severity: parsed.severity,
    });
  }

  // ── Add rule ───────────────────────────────────────────────────────────────
  function addRule(e) {
    e.preventDefault();
    if (!form.feature || form.threshold === '' || form.threshold === undefined) {
      setFeedback({ type: 'error', msg: 'Feature and threshold are required.' });
      return;
    }
    dispatch({
      type: 'ADD_ALERT_RULE',
      rule: {
        id: generateUUID(),
        featureOfInterest: form.feature,
        condition: form.condition,
        threshold: parseFloat(form.threshold),
        severity: form.severity,
        muted: false,
        createdAt: Date.now(),
      },
    });
    setForm({ feature: '', condition: 'above', threshold: '', severity: 'warning' });
    setNlQuery('');
    setNlParsed(null);
    setFeedback({ type: 'success', msg: 'Alert rule added.' });
    setTimeout(() => setFeedback(null), 2500);
  }

  // ── History actions ────────────────────────────────────────────────────────
  function ackAll() {
    dispatch({ type: 'ACKNOWLEDGE_ALL_ALERTS' });
  }

  function clearHistory() {
    dispatch({ type: 'CLEAR_ALERT_HISTORY' });
  }

  // ── Derived stats ──────────────────────────────────────────────────────────
  const unackedCount = history.filter((h) => !h.acknowledged).length;
  const criticalCount = history.filter((h) => h.severity === 'critical').length;

  const filteredHistory = history.filter((h) => {
    if (filter === 'unacked') return !h.acknowledged;
    if (filter === 'critical') return h.severity === 'critical';
    if (filter === 'warning') return h.severity === 'warning';
    return true;
  });

  // ── Parsed field display helper ────────────────────────────────────────────
  function ParsedField({ label, value, missing, sevClass }) {
    const cls =
      'alerts-nl-field' +
      (missing ? ' alerts-nl-field--missing' : ' alerts-nl-field--ok') +
      (sevClass ? ` alerts-nl-field--sev-${sevClass}` : '');
    return (
      <div className={cls}>
        <span className="alerts-nl-field-key">{label}</span>
        <span className={'alerts-nl-field-value' + (sevClass ? ' alerts-nl-field-value--sev' : '')}>
          {missing ? '—' : value}
        </span>
      </div>
    );
  }

  return (
    <div className="page-container">

      {/* ── Stats row ── */}
      <div className="alerts-stats-row">
        <div className="alerts-stat-card">
          <Bell size={22} className="alerts-stat-icon" />
          <div>
            <div className="alerts-stat-value">{rules.length}</div>
            <div className="alerts-stat-label">Active Rules</div>
          </div>
        </div>
        <div className="alerts-stat-card">
          <Activity size={22} className="alerts-stat-icon" />
          <div>
            <div className="alerts-stat-value">{history.length}</div>
            <div className="alerts-stat-label">Total Fired</div>
          </div>
        </div>
        <div className={'alerts-stat-card' + (unackedCount > 0 ? ' alerts-stat-card--warn' : '')}>
          <AlertTriangle size={22} className="alerts-stat-icon" />
          <div>
            <div className="alerts-stat-value">{unackedCount}</div>
            <div className="alerts-stat-label">Unacknowledged</div>
          </div>
        </div>
      </div>

      <div className="alerts-main-grid">

        {/* ── Left column: rule creation + rule list ── */}
        <div className="alerts-left">

          {/* Create rule card */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-header">
              <Plus size={18} className="card-header-icon" />
              <h2 className="card-title">New Alert Rule</h2>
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

            {/* NL input */}
            <div className="form-group">
              <label className="form-label">Describe in natural language</label>
              <div className="ask-textarea-wrap" style={{ marginBottom: 8 }}>
                <textarea
                  className="form-input alerts-nl-textarea"
                  rows={2}
                  placeholder="e.g. Alert me when temperature exceeds 30°C"
                  value={nlQuery}
                  onChange={(e) => { setNlQuery(e.target.value); setNlParsed(null); }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm ask-parse-btn"
                  onClick={handleNlParse}
                  disabled={!nlQuery.trim()}
                >
                  Parse
                </button>
              </div>

              <div className="alerts-nl-examples">
                <span className="alerts-nl-examples-label">Try:</span>
                {NL_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    className="alerts-nl-chip"
                    onClick={() => handleNlExample(ex)}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            {/* Parsed preview */}
            {nlParsed && (
              <div className={'alerts-nl-parsed' + (nlParsed.feature && nlParsed.threshold !== '' ? ' alerts-nl-parsed--ok' : '')}>
                <div className="alerts-nl-parsed-label">
                  <Check size={12} />
                  Parsed result
                </div>
                <div className="alerts-nl-parsed-fields">
                  <ParsedField label="Feature" value={nlParsed.feature} missing={!nlParsed.feature} />
                  <ParsedField label="Condition" value={nlParsed.condition} />
                  <ParsedField label="Threshold" value={nlParsed.threshold} missing={nlParsed.threshold === ''} />
                  <ParsedField
                    label="Severity"
                    value={
                      <span className="alerts-nl-field-value--sev">
                        <SeverityIcon severity={nlParsed.severity} size={12} />
                        {nlParsed.severity}
                      </span>
                    }
                    sevClass={nlParsed.severity}
                  />
                </div>
                {(!nlParsed.feature || nlParsed.threshold === '') && (
                  <p className="alerts-nl-hint">
                    Some fields could not be detected — fill them in below.
                  </p>
                )}
              </div>
            )}

            {/* Manual form */}
            <form onSubmit={addRule} style={{ marginTop: 16 }}>
              <div className="form-group">
                <label className="form-label">
                  Feature of Interest <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Temperature"
                  value={form.feature}
                  onChange={(e) => setForm((p) => ({ ...p, feature: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Condition &amp; Threshold <span className="required">*</span></label>
                <div className="alerts-condition-row">
                  <select
                    className="form-input alerts-condition-select"
                    value={form.condition}
                    onChange={(e) => setForm((p) => ({ ...p, condition: e.target.value }))}
                  >
                    <option value="above">above</option>
                    <option value="below">below</option>
                    <option value="equal">equal to</option>
                  </select>
                  <input
                    type="number"
                    className="form-input alerts-threshold-input"
                    placeholder="Value"
                    step="0.1"
                    value={form.threshold}
                    onChange={(e) => setForm((p) => ({ ...p, threshold: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Severity</label>
                <div className="alerts-severity-row">
                  {['info', 'warning', 'critical'].map((sev) => (
                    <button
                      key={sev}
                      type="button"
                      className={
                        'alerts-severity-btn alerts-severity-btn--' +
                        sev +
                        (form.severity === sev ? ' alerts-severity-btn--active' : '')
                      }
                      onClick={() => setForm((p) => ({ ...p, severity: sev }))}
                    >
                      <SeverityIcon severity={sev} />
                      {sev.charAt(0).toUpperCase() + sev.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={!form.feature || form.threshold === ''}
              >
                <Plus size={15} />
                Add Rule
              </button>
            </form>
          </div>

          {/* Rules list */}
          <div className="card">
            <div className="card-header">
              <Bell size={18} className="card-header-icon" />
              <h2 className="card-title">Rules</h2>
              <span className="count-badge">{rules.length}</span>
            </div>

            {rules.length === 0 ? (
              <div className="empty-state-small">
                <Bell size={28} className="empty-state-icon" />
                <p>No alert rules yet.</p>
              </div>
            ) : (
              <div className="alerts-rules-list">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={
                      'alerts-rule-item alerts-rule-item--' +
                      rule.severity +
                      (rule.muted ? ' alerts-rule-item--muted' : '')
                    }
                  >
                    <div className="alerts-rule-header">
                      <span className={'alerts-rule-badge alerts-rule-badge--' + rule.severity}>
                        <SeverityIcon severity={rule.severity} />
                        {rule.severity.toUpperCase()}
                      </span>
                      <div className="alerts-rule-actions">
                        <button
                          className="btn-icon"
                          title={rule.muted ? 'Unmute' : 'Mute'}
                          onClick={() => dispatch({ type: 'MUTE_ALERT_RULE', ruleId: rule.id })}
                        >
                          {rule.muted ? <Volume2 size={13} /> : <VolumeX size={13} />}
                        </button>
                        <button
                          className="btn-icon btn-icon-danger"
                          title="Delete rule"
                          onClick={() => dispatch({ type: 'REMOVE_ALERT_RULE', ruleId: rule.id })}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                    <div className="alerts-rule-body">
                      <span className="alerts-rule-feature">{rule.featureOfInterest}</span>
                      <span className="alerts-rule-condition">
                        {rule.condition} {rule.threshold}
                      </span>
                    </div>
                    {rule.muted && (
                      <span className="alerts-rule-muted-tag">muted</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Right column: alert history ── */}
        <div className="card alerts-history-card">
          <div className="card-header">
            <Activity size={18} className="card-header-icon" />
            <h2 className="card-title">Alert History</h2>
            <span className="count-badge">{history.length}</span>
          </div>

          <div className="alerts-history-toolbar">
            <div className="alerts-filter-group">
              {[
                { key: 'all', label: 'All' },
                { key: 'unacked', label: `Unacknowledged (${unackedCount})` },
                { key: 'critical', label: `Critical (${criticalCount})` },
                { key: 'warning', label: 'Warning' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  className={'alerts-filter-btn' + (filter === key ? ' alerts-filter-btn--active' : '')}
                  onClick={() => setFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="alerts-history-actions">
              {unackedCount > 0 && (
                <button className="btn btn-outline btn-sm" onClick={ackAll}>
                  <CheckCheck size={14} />
                  Ack All
                </button>
              )}
              {history.length > 0 && (
                <button className="btn btn-outline btn-sm" onClick={clearHistory}>
                  <XCircle size={14} />
                  Clear
                </button>
              )}
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="empty-state-small">
              <Bell size={28} className="empty-state-icon" />
              <p>{history.length === 0 ? 'No alerts fired yet.' : 'No alerts match this filter.'}</p>
            </div>
          ) : (
            <div className="alerts-history-list">
              {filteredHistory.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    'alerts-entry alerts-entry--' +
                    entry.severity +
                    (entry.acknowledged ? ' alerts-entry--acked' : '')
                  }
                >
                  <div className="alerts-entry-header">
                    <span className={'alerts-entry-badge alerts-entry-badge--' + entry.severity}>
                      <SeverityIcon severity={entry.severity} size={11} />
                      {entry.severity.toUpperCase()}
                    </span>
                    {!entry.acknowledged && (
                      <button
                        className="btn-icon btn-sm"
                        title="Acknowledge"
                        onClick={() =>
                          dispatch({ type: 'ACKNOWLEDGE_ALERT', alertId: entry.id })
                        }
                      >
                        <Check size={12} />
                      </button>
                    )}
                  </div>

                  <div className="alerts-entry-body">
                    <span className="alerts-entry-feature">{entry.featureOfInterest}</span>
                    <span className="alerts-entry-expr">
                      {entry.condition} {entry.threshold}
                    </span>
                    <span className="alerts-entry-value">got {entry.value}</span>
                  </div>

                  <div className="alerts-entry-meta">
                    {entry.location && (
                      <span className="alerts-entry-meta-item">
                        <MapPin size={10} />
                        {entry.location}
                      </span>
                    )}
                    <span className="alerts-entry-meta-item">
                      <Clock size={10} />
                      {formatTime(entry.firedAt)}
                    </span>
                    {entry.acknowledged && (
                      <span className="alerts-entry-ack-tag">
                        <Check size={10} />
                        Acknowledged
                      </span>
                    )}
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
