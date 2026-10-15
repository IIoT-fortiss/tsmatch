/**
 * HomePage — broker connection panel.
 * Three presets:
 *   1. fortiss IIoT Lab  — remote lab broker (VITE_IIOTLAB_BROKER_URL:9001)
 *   2. FIT IoT-LAB       — local broker + fitiot_adapter (VITE_FITIOT_BROKER_URL:9001)
 *   3. Custom Broker     — manual host / port / credentials
 */

const IIOTLAB_HOST = import.meta.env.VITE_IIOTLAB_BROKER_URL || '10.0.32.39';
const FITIOT_HOST  = import.meta.env.VITE_FITIOT_BROKER_URL  || '10.0.32.39';

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Wifi, WifiOff, Zap, Cpu, Settings, ChevronRight, Info, AlertCircle, Radio, Activity, CheckCircle, Clock } from 'lucide-react';
import Constants from '../constant/constants.js';
import MQTTClientService from '../service/MQTTClientService.js';

const LS_KEY = 'tsmatch_last_broker';

export default function HomePage() {
  const connected     = useSelector((state) => state.broker.connected);
  const constantsObj  = useSelector((state) => state.constants.constantsObject);
  const fitiotStatus  = useSelector((state) => state.fitiot?.status);
  const deviceList    = useSelector((state) => state.device.deviceList);
  const activeSensors = useSelector((state) => state.device.activeSensors);

  const [form, setForm] = useState({
    BROKER_URL: '', BROKER_PORT: '', BROKER_USERNAME: '', BROKER_PASSWORD: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [connecting, setConnecting]     = useState(null); // 'iiotlab' | 'fitiot' | 'custom' | null
  const [feedback, setFeedback]         = useState(null);
  const [discoveryMode, setDiscoveryMode] = useState(
    () => constantsObj?.DISCOVERY_MODE || Constants.constants.DISCOVERY_MODE || 'coaty'
  );

  // Load saved settings on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm({
          BROKER_URL:      parsed.BROKER_URL      || '',
          BROKER_PORT:     parsed.BROKER_PORT      || '',
          BROKER_USERNAME: parsed.BROKER_USERNAME  || '',
          BROKER_PASSWORD: parsed.BROKER_PASSWORD  || '',
        });
      }
    } catch (_) { /* ignore */ }
  }, []);

  // Sync when Redux constants change (e.g. StorageService.load on startup)
  useEffect(() => {
    if (constantsObj?.BROKER_URL) {
      setForm((prev) => ({
        BROKER_URL:      constantsObj.BROKER_URL      || prev.BROKER_URL,
        BROKER_PORT:     constantsObj.BROKER_PORT      || prev.BROKER_PORT,
        BROKER_USERNAME: constantsObj.BROKER_USERNAME  || prev.BROKER_USERNAME,
        BROKER_PASSWORD: constantsObj.BROKER_PASSWORD  || prev.BROKER_PASSWORD,
      }));
    }
  }, [constantsObj]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // ── preset: fortiss IIoT Lab ─────────────────────────────────────────────
  function connectIIoTLab() {
    MQTTClientService.close();
    Constants.switchToIIoTLab();
    setConnecting('iiotlab');
    setFeedback(null);
    MQTTClientService.connect();
    setTimeout(() => setConnecting(null), 2000);
  }

  // ── preset: FIT IoT-LAB ──────────────────────────────────────────────────
  function connectFITIoT() {
    MQTTClientService.close();
    Constants.switchToFITIoT();
    setConnecting('fitiot');
    setFeedback(null);
    MQTTClientService.connect();
    // Send start command once connected so the adapter ensures its experiment is running
    setTimeout(() => {
      MQTTClientService.sendFitIoTCommand('start');
      setConnecting(null);
    }, 2000);
  }

  // ── custom broker ────────────────────────────────────────────────────────
  function connectCustom(e) {
    e.preventDefault();
    if (!form.BROKER_URL || !form.BROKER_PORT) {
      setFeedback({ type: 'error', msg: 'URL and Port are required.' });
      return;
    }
    MQTTClientService.close();
    Constants.updateConstants(form);
    try { localStorage.setItem(LS_KEY, JSON.stringify(form)); } catch (_) { /* ignore */ }
    setConnecting('custom');
    setFeedback(null);
    MQTTClientService.connect();
    setTimeout(() => setConnecting(null), 1000);
  }

  function disconnect() {
    MQTTClientService.close();
    setFeedback({ type: 'info', msg: 'Disconnected.' });
  }

  function handleDiscoveryMode(mode) {
    setDiscoveryMode(mode);
    Constants.setDiscoveryMode(mode);
    // Re-subscribe with the new mode if already connected
    if (connected) {
      MQTTClientService.close();
      MQTTClientService.connect();
    }
    setFeedback({ type: 'info', msg: `Discovery mode set to ${mode.toUpperCase()}. ${connected ? 'Reconnecting…' : ''}` });
  }

  const currentUrl = Constants.constants.BROKER_URL
    ? `ws://${Constants.constants.BROKER_URL}:${Constants.constants.BROKER_PORT}/mqtt`
    : 'Not configured';

  const isFitIoTActive = connected && Constants.constants.BROKER_URL === FITIOT_HOST;
  const now = Date.now();
  const ACTIVE_MS = 120000;
  const fitIoTSensors = deviceList.filter((d) => d.objectId?.startsWith('urn:fitiot:'));
  const fitIoTActive  = fitIoTSensors.filter((d) => activeSensors[d.objectId] && (now - activeSensors[d.objectId]) < ACTIVE_MS);
  const statusAge = fitiotStatus ? now - fitiotStatus.ts : Infinity;
  const adapterAlive = statusAge < 90000; // status is published every 60s

  return (
    <div className="page-container">

      {/* ── Connection status bar ── */}
      <div className={'status-card' + (connected ? ' status-card--connected' : ' status-card--disconnected')}>
        <div className="status-card-icon">
          {connected ? <Wifi size={28} /> : <WifiOff size={28} />}
        </div>
        <div className="status-card-info">
          <h3 className="status-card-title">{connected ? 'Connected' : 'Not Connected'}</h3>
          <p className="status-card-url">{currentUrl}</p>
        </div>
        {connected && (
          <button className="btn btn-outline-danger btn-sm" onClick={disconnect}>
            Disconnect
          </button>
        )}
      </div>

      {feedback && (
        <div className={'feedback-banner feedback-banner--' + feedback.type}>
          <Info size={16} />
          {feedback.msg}
        </div>
      )}

      <div className="home-grid">

        {/* ── Panel 1: fortiss IIoT Lab ── */}
        <div className="card">
          <div className="card-header">
            <Zap size={20} className="card-header-icon" />
            <h2 className="card-title">fortiss IIoT Lab</h2>
          </div>
          <p className="card-description">
            Connect to the fortiss IIoT Lab environment. Access all sensors registered in the lab network.
          </p>
          <div className="iiotlab-info">
            <div className="iiotlab-info-row">
              <span className="label">Host</span>
              <span className="value">{IIOTLAB_HOST}</span>
            </div>
            <div className="iiotlab-info-row">
              <span className="label">Port</span>
              <span className="value">9001 (WebSocket)</span>
            </div>
          </div>
          <button
            className="btn btn-primary btn-full"
            onClick={connectIIoTLab}
            disabled={connecting !== null}
          >
            {connecting === 'iiotlab' ? 'Connecting…' : 'Connect to IIoT Lab'}
            <ChevronRight size={16} />
          </button>
        </div>

        {/* ── Panel 2: FIT IoT-LAB ── */}
        <div className={'card card--fitiot' + (isFitIoTActive ? ' card--fitiot-active' : '')}>
          <div className="card-header">
            <Cpu size={20} className="card-header-icon card-header-icon--teal" />
            <h2 className="card-title card-title--teal">FIT IoT-LAB</h2>
            {isFitIoTActive && (
              <span className={'fitiot-status-badge' + (adapterAlive ? ' fitiot-status-badge--running' : ' fitiot-status-badge--idle')}>
                {adapterAlive ? <><Activity size={11} /> Running</> : <><Clock size={11} /> Idle</>}
              </span>
            )}
          </div>
          <p className="card-description">
            Connect to the local TSMatch broker and stream live sensor data from FIT IoT-LAB M3 nodes
            via the fitiot_adapter (grenoble testbed).
          </p>
          <div className="iiotlab-info iiotlab-info--fitiot">
            <div className="iiotlab-info-row">
              <span className="label">Host</span>
              <span className="value">{FITIOT_HOST}</span>
            </div>
            <div className="iiotlab-info-row">
              <span className="label">Port</span>
              <span className="value">9001 (WebSocket)</span>
            </div>
            <div className="iiotlab-info-row">
              <span className="label">Nodes</span>
              <span className="value">grenoble m3-103–106</span>
            </div>
          </div>

          {isFitIoTActive && (
            <div className="fitiot-live-status">
              <div className="fitiot-live-row">
                <CheckCircle size={13} className="fitiot-live-icon fitiot-live-icon--sensors" />
                <span>{fitIoTSensors.length} sensors discovered</span>
                {fitIoTActive.length > 0 && (
                  <span className="fitiot-live-active-badge">{fitIoTActive.length} active</span>
                )}
              </div>
              {adapterAlive && fitiotStatus && (
                <div className="fitiot-live-row">
                  <Activity size={13} className="fitiot-live-icon fitiot-live-icon--readings" />
                  <span>{fitiotStatus.readings_per_min} readings/min</span>
                  {fitiotStatus.active_requests > 0 && (
                    <span className="fitiot-live-req-badge">{fitiotStatus.active_requests} requests</span>
                  )}
                </div>
              )}
              {!adapterAlive && (
                <div className="fitiot-live-row fitiot-live-row--warn">
                  <AlertCircle size={13} />
                  <span>Adapter not responding — check fitiot_adapter logs</span>
                </div>
              )}
            </div>
          )}

          {!isFitIoTActive && (
            <div className="fitiot-note">
              <AlertCircle size={13} />
              Requires <code>fitiot_adapter</code> to be running locally.
            </div>
          )}

          <button
            className="btn btn-fitiot btn-full"
            onClick={connectFITIoT}
            disabled={connecting !== null}
          >
            {connecting === 'fitiot' ? 'Connecting…' : isFitIoTActive ? 'Reconnect / Start' : 'Connect to FIT IoT-LAB'}
            <ChevronRight size={16} />
          </button>
        </div>

        {/* ── Panel 3: Custom Broker ── */}
        <div className="card">
          <div className="card-header">
            <Settings size={20} className="card-header-icon" />
            <h2 className="card-title">Custom Broker</h2>
          </div>
          <form onSubmit={connectCustom} className="broker-form">
            <div className="form-group">
              <label htmlFor="BROKER_URL" className="form-label">Broker URL</label>
              <input
                id="BROKER_URL" name="BROKER_URL" type="text"
                className="form-input" placeholder="e.g. 192.168.1.100"
                value={form.BROKER_URL} onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_PORT" className="form-label">Port (WebSocket)</label>
              <input
                id="BROKER_PORT" name="BROKER_PORT" type="number"
                className="form-input" placeholder="e.g. 9001"
                value={form.BROKER_PORT} onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_USERNAME" className="form-label">Username (optional)</label>
              <input
                id="BROKER_USERNAME" name="BROKER_USERNAME" type="text"
                className="form-input" placeholder="Username"
                value={form.BROKER_USERNAME} onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_PASSWORD" className="form-label">Password (optional)</label>
              <div className="input-with-toggle">
                <input
                  id="BROKER_PASSWORD" name="BROKER_PASSWORD"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input" placeholder="Password"
                  value={form.BROKER_PASSWORD} onChange={handleChange}
                />
                <button
                  type="button" className="input-toggle-btn"
                  onClick={() => setShowPassword((s) => !s)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={connecting !== null}>
              {connecting === 'custom' ? 'Connecting…' : 'Connect'}
              <ChevronRight size={16} />
            </button>
          </form>
        </div>

      </div>

      {/* ── Discovery Mode ── */}
      <div className="discovery-mode-panel">
        <div className="discovery-mode-header">
          <Radio size={16} className="discovery-mode-icon" />
          <span className="discovery-mode-title">Thing Discovery Mode</span>
        </div>
        <p className="discovery-mode-desc">
          Controls how sensors are registered. Both modes write to Neo4j and feed the semantic
          matchmaking engine — only the transport differs.
        </p>
        <div className="discovery-mode-btns">
          <button
            className={'discovery-mode-btn' + (discoveryMode === 'coaty' ? ' discovery-mode-btn--active' : '')}
            onClick={() => handleDiscoveryMode('coaty')}
          >
            <strong>Coaty</strong>
            <span className="discovery-mode-sublabel">IoT Things advertise via Coaty MQTT</span>
          </button>
          <button
            className={'discovery-mode-btn' + (discoveryMode === 'mdns' ? ' discovery-mode-btn--active' : '')}
            onClick={() => handleDiscoveryMode('mdns')}
          >
            <strong>mDNS / WoT TD</strong>
            <span className="discovery-mode-sublabel">Broker discovered via DNS-SD; TDs on tsdiscovery/td/+</span>
          </button>
        </div>
      </div>

      {/* ── About ── */}
      <div className="about-section">
        <h3 className="about-title">About TSMatch Dashboard</h3>
        <p className="about-text">
          TSMatch is an IoT monitoring platform developed by fortiss GmbH. This web dashboard
          provides real-time sensor discovery, service request management, and live data
          visualization over MQTT/WebSocket.
        </p>
        <p className="about-version">Version {Constants.constants.version}</p>
      </div>

    </div>
  );
}
