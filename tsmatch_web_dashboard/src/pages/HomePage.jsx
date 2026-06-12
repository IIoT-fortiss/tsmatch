/**
 * HomePage — broker connection form.
 * - IIoT Lab quick connect preset
 * - Custom broker form (URL, Port, Username, Password)
 * - Connection status display
 */

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Wifi, WifiOff, Zap, Settings, ChevronRight, Info } from 'lucide-react';
import Constants from '../constant/constants.js';
import MQTTClientService from '../service/MQTTClientService.js';

const LS_KEY = 'tsmatch_last_broker';

export default function HomePage() {
  const connected = useSelector((state) => state.broker.connected);
  const constantsObject = useSelector((state) => state.constants.constantsObject);

  const [form, setForm] = useState({
    BROKER_URL: '',
    BROKER_PORT: '',
    BROKER_USERNAME: '',
    BROKER_PASSWORD: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Load saved settings on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setForm({
          BROKER_URL: parsed.BROKER_URL || '',
          BROKER_PORT: parsed.BROKER_PORT || '',
          BROKER_USERNAME: parsed.BROKER_USERNAME || '',
          BROKER_PASSWORD: parsed.BROKER_PASSWORD || '',
        });
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Sync from Redux when constantsObject changes (e.g. after StorageService.load)
  useEffect(() => {
    if (constantsObject && constantsObject.BROKER_URL) {
      setForm((prev) => ({
        BROKER_URL: constantsObject.BROKER_URL || prev.BROKER_URL,
        BROKER_PORT: constantsObject.BROKER_PORT || prev.BROKER_PORT,
        BROKER_USERNAME: constantsObject.BROKER_USERNAME || prev.BROKER_USERNAME,
        BROKER_PASSWORD: constantsObject.BROKER_PASSWORD || prev.BROKER_PASSWORD,
      }));
    }
  }, [constantsObject]);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function connectWithIIoTLab() {
    MQTTClientService.close();
    Constants.switchToIIoTLab();
    setConnecting(true);
    setFeedback(null);
    MQTTClientService.connect();
    setTimeout(() => {
      setConnecting(false);
      if (MQTTClientService.mqtt && MQTTClientService.mqtt.connected) {
        setFeedback({ type: 'success', msg: 'Connected to IIoT Lab!' });
      }
    }, 2000);
  }

  function connectCustom(e) {
    e.preventDefault();
    if (!form.BROKER_URL || !form.BROKER_PORT) {
      setFeedback({ type: 'error', msg: 'URL and Port are required.' });
      return;
    }
    MQTTClientService.close();
    Constants.updateConstants(form);
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(form));
    } catch (err) {
      // ignore
    }
    setConnecting(true);
    setFeedback(null);
    MQTTClientService.connect();
    setTimeout(() => {
      setConnecting(false);
    }, 1000);
  }

  function disconnect() {
    MQTTClientService.close();
    setFeedback({ type: 'info', msg: 'Disconnected.' });
  }

  const currentUrl = Constants.constants.BROKER_URL
    ? `ws://${Constants.constants.BROKER_URL}:${Constants.constants.BROKER_PORT}/mqtt`
    : 'Not configured';

  return (
    <div className="page-container">
      {/* Status card */}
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
        {/* Quick connect: IIoT Lab */}
        <div className="card">
          <div className="card-header">
            <Zap size={20} className="card-header-icon" />
            <h2 className="card-title">Quick Connect</h2>
          </div>
          <p className="card-description">
            Connect to the fortiss IIoT Lab environment with pre-configured settings.
          </p>
          <div className="iiotlab-info">
            <div className="iiotlab-info-row">
              <span className="label">Host</span>
              <span className="value">10.0.32.39</span>
            </div>
            <div className="iiotlab-info-row">
              <span className="label">Port</span>
              <span className="value">9001</span>
            </div>
            <div className="iiotlab-info-row">
              <span className="label">User</span>
              <span className="value">tsmatchdemouser</span>
            </div>
          </div>
          <button
            className="btn btn-primary btn-full"
            onClick={connectWithIIoTLab}
            disabled={connecting}
          >
            {connecting ? 'Connecting…' : 'Connect to IIoT Lab'}
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Custom broker form */}
        <div className="card">
          <div className="card-header">
            <Settings size={20} className="card-header-icon" />
            <h2 className="card-title">Custom Broker</h2>
          </div>
          <form onSubmit={connectCustom} className="broker-form">
            <div className="form-group">
              <label htmlFor="BROKER_URL" className="form-label">Broker URL</label>
              <input
                id="BROKER_URL"
                name="BROKER_URL"
                type="text"
                className="form-input"
                placeholder="e.g. 192.168.1.100"
                value={form.BROKER_URL}
                onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_PORT" className="form-label">Port (WebSocket)</label>
              <input
                id="BROKER_PORT"
                name="BROKER_PORT"
                type="number"
                className="form-input"
                placeholder="e.g. 9001"
                value={form.BROKER_PORT}
                onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_USERNAME" className="form-label">Username (optional)</label>
              <input
                id="BROKER_USERNAME"
                name="BROKER_USERNAME"
                type="text"
                className="form-input"
                placeholder="Username"
                value={form.BROKER_USERNAME}
                onChange={handleChange}
              />
            </div>
            <div className="form-group">
              <label htmlFor="BROKER_PASSWORD" className="form-label">Password (optional)</label>
              <div className="input-with-toggle">
                <input
                  id="BROKER_PASSWORD"
                  name="BROKER_PASSWORD"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Password"
                  value={form.BROKER_PASSWORD}
                  onChange={handleChange}
                />
                <button
                  type="button"
                  className="input-toggle-btn"
                  onClick={() => setShowPassword((s) => !s)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
            <button type="submit" className="btn btn-primary btn-full" disabled={connecting}>
              {connecting ? 'Connecting…' : 'Connect'}
              <ChevronRight size={16} />
            </button>
          </form>
        </div>
      </div>

      {/* About section */}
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
