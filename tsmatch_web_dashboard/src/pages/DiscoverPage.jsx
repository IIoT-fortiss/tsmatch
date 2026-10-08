/**
 * DiscoverPage — live sensor list from MQTT discovery, searchable.
 */

import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  RefreshCw,
  Thermometer,
  Droplets,
  Wind,
  Gauge,
  Sun,
  Volume2,
  Cpu,
  X,
  Info,
  ChevronRight,
  MapPin,
  Tag,
} from 'lucide-react';
import MQTTClientService from '../service/MQTTClientService.js';
import DeviceService from '../service/DeviceService.js';

function getDeviceIcon(name = '') {
  const n = name.toLowerCase();
  if (n.includes('temperature') || n.includes('temp')) return <Thermometer size={22} />;
  if (n.includes('humidity') || n.includes('humid')) return <Droplets size={22} />;
  if (n.includes('co2') || n.includes('carbon')) return <Wind size={22} />;
  if (n.includes('pressure')) return <Gauge size={22} />;
  if (n.includes('light') || n.includes('lux')) return <Sun size={22} />;
  if (n.includes('sound') || n.includes('noise') || n.includes('audio')) return <Volume2 size={22} />;
  return <Cpu size={22} />;
}

function DeviceDetailModal({ device, onClose, onSelect }) {
  if (!device) return null;
  const locationText = DeviceService.getLocationTextFromDeviceDefinition(device);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Device Details</h2>
          <button className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="detail-row">
            <span className="detail-label">Name</span>
            <span className="detail-value">{device.name}</span>
          </div>
          {device.thing && (
            <div className="detail-row">
              <span className="detail-label">Thing</span>
              <span className="detail-value">{device.thing}</span>
            </div>
          )}
          {device.description && (
            <div className="detail-row">
              <span className="detail-label">Description</span>
              <span className="detail-value">{device.description}</span>
            </div>
          )}
          <div className="detail-row">
            <span className="detail-label">Location</span>
            <span className="detail-value">{locationText}</span>
          </div>
          {device.unit && (
            <div className="detail-row">
              <span className="detail-label">Unit</span>
              <span className="detail-value">{device.unit}</span>
            </div>
          )}
          {device.source && (
            <div className="detail-row">
              <span className="detail-label">Source</span>
              <span className="detail-value detail-value--mono">{device.source}</span>
            </div>
          )}
          {device.objectId && (
            <div className="detail-row">
              <span className="detail-label">Object ID</span>
              <span className="detail-value detail-value--mono">{device.objectId}</span>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Close</button>
          <button className="btn btn-primary" onClick={() => onSelect(device)}>
            Use in Services
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function DiscoverPage() {
  const deviceList = useSelector((state) => state.device.deviceList);
  const activeSensors = useSelector((state) => state.device.activeSensors);
  const connected = useSelector((state) => state.broker.connected);
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  const ACTIVE_THRESHOLD_MS = 120000; // 2 minutes

  function isSensorActive(device) {
    const lastSeen = activeSensors[device.objectId];
    return lastSeen !== undefined && (now - lastSeen) < ACTIVE_THRESHOLD_MS;
  }

  const filtered = deviceList.filter((d) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (d.name || '').toLowerCase().includes(q) ||
      (d.description || '').toLowerCase().includes(q) ||
      (d.thing || '').toLowerCase().includes(q)
    );
  });

  function handleRefresh() {
    setRefreshing(true);
    MQTTClientService.rediscoverSensors();
    setTimeout(() => setRefreshing(false), 2000);
  }

  function handleSelect(device) {
    setSelectedDevice(null);
    navigate('/services', { state: { device } });
  }

  return (
    <div className="page-container">
      {/* Toolbar */}
      <div className="discover-toolbar">
        <div className="search-wrapper">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            className="search-input"
            placeholder="Search sensors…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="search-clear" onClick={() => setSearch('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="discover-toolbar-actions">
          <div className={'status-pill' + (connected ? ' status-pill--connected' : ' status-pill--disconnected')}>
            <span className="status-pill-dot" />
            {connected ? 'Connected' : 'Disconnected'}
          </div>
          <div className="device-count-badge">
            <Cpu size={14} />
            <span>{filtered.length} / {deviceList.length}</span>
          </div>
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

      {/* Device list */}
      {filtered.length === 0 ? (
        <div className="empty-state">
          <Cpu size={48} className="empty-state-icon" />
          <h3 className="empty-state-title">No sensors found</h3>
          <p className="empty-state-text">
            {search
              ? 'Try a different search term.'
              : connected
              ? 'Waiting for sensors to announce themselves…'
              : 'Connect to a broker to discover sensors.'}
          </p>
          {!search && (
            <button className="btn btn-primary" onClick={handleRefresh}>
              <RefreshCw size={14} />
              Refresh
            </button>
          )}
        </div>
      ) : (
        <div className="device-grid">
          {filtered.map((device) => {
            const locationText = DeviceService.getLocationTextFromDeviceDefinition(device);
            const active = isSensorActive(device);
            return (
              <div key={`${device.objectId}-${device.source}`} className="device-card">
                <div className="device-card-main" onClick={() => setSelectedDevice(device)}>
                  <div className="device-card-icon-wrapper">
                    <div className="device-card-icon">
                      {getDeviceIcon(device.name)}
                    </div>
                    <span
                      className={`device-status-dot ${active ? 'device-status-dot--active' : 'device-status-dot--inactive'}`}
                      title={active ? 'Active — sending data' : 'Inactive — no recent data'}
                    />
                  </div>
                  <div className="device-card-info">
                    <h3 className="device-card-name">{device.name}</h3>
                    {device.description && (
                      <p className="device-card-description">{device.description}</p>
                    )}
                    <div className="device-card-meta">
                      {locationText && locationText !== 'Unknown location' && (
                        <span className="device-card-meta-item">
                          <MapPin size={12} />
                          {locationText.length > 40 ? locationText.slice(0, 37) + '…' : locationText}
                        </span>
                      )}
                      {device.unit && (
                        <span className="device-card-meta-item">
                          <Tag size={12} />
                          {device.unit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="device-card-actions">
                  <button
                    className="device-card-action"
                    onClick={() => setSelectedDevice(device)}
                  >
                    <Info size={14} />
                    Details
                  </button>
                  <div className="device-card-action-divider" />
                  <button
                    className="device-card-action"
                    onClick={() => handleSelect(device)}
                  >
                    <ChevronRight size={14} />
                    Select
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedDevice && (
        <DeviceDetailModal
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
          onSelect={handleSelect}
        />
      )}
    </div>
  );
}
