/**
 * AboutPage — project info, architecture overview, how-to-use guide.
 */

import React, { useState } from 'react';
import {
  Info,
  Radio,
  Search,
  Settings2,
  Activity,
  MessageSquare,
  Bell,
  GitBranch,
  Layers,
  Cpu,
  Database,
  Wifi,
  Shield,
  ChevronDown,
  ChevronUp,
  ExternalLink,
} from 'lucide-react';
import Constants from '../constant/constants.js';

const COMPONENTS = [
  {
    icon: <Radio size={18} />,
    title: 'thing',
    badge: 'Node.js',
    desc: 'Raspberry Pi sensor agent. Reads air quality, particulate, and sound sensors. Publishes WoT Thing Descriptions via Coaty or mDNS.',
  },
  {
    icon: <Search size={18} />,
    title: 'thing_discovery',
    badge: 'TypeScript',
    desc: 'Listens for Thing Descriptions and stores sensor metadata in Neo4j. Supports both Coaty and mDNS/WoT discovery modes.',
  },
  {
    icon: <Database size={18} />,
    title: 'graphdb',
    badge: 'Neo4j',
    desc: 'Graph database holding the sensor knowledge graph. Used by the semantic matchmaking engine to resolve spatial and semantic queries.',
  },
  {
    icon: <Layers size={18} />,
    title: 'semantic_matchmaking',
    badge: 'Python',
    desc: 'Core engine: resolves service requests to matching sensor groups using SPARQL over the knowledge graph. Responds via MQTT.',
  },
  {
    icon: <Activity size={18} />,
    title: 'data_aggregation',
    badge: 'Python',
    desc: 'Subscribes to matched sensor streams, aggregates readings over 10-second windows, and publishes aggregated observations.',
  },
  {
    icon: <Wifi size={18} />,
    title: 'broker',
    badge: 'Mosquitto',
    desc: 'MQTT broker (port 1883 / WS 9001). Central message bus for all TSMatch components and the web dashboard.',
  },
  {
    icon: <Cpu size={18} />,
    title: 'fitiot_adapter',
    badge: 'Python',
    desc: 'Bridges FIT IoT-LAB M3 node serial output to MQTT RAW_OBSERVATION messages. Handles LPS331AP temperature offsets.',
  },
  {
    icon: <Shield size={18} />,
    title: 'esi / ontology_interface',
    badge: 'Python',
    desc: 'Optional external semantic interface. Exposes the ontology for third-party integrations and vocabulary lookups.',
  },
];

const MQTT_TOPICS = [
  { name: 'NDATA.DISCOVERY', desc: 'Sensors announce themselves (Coaty mode).' },
  { name: 'NDATA.DEADVERTIZE', desc: 'Sensor going offline notification.' },
  { name: 'NDATA.SERVICE_REQUEST', desc: 'Dashboard sends a monitoring request.' },
  { name: 'NDATA.SERVICE_RESPONSE', desc: 'Engine responds with matched sensor groups.' },
  { name: 'NDATA.DELETE_SERVICE_REQUEST', desc: 'Request deletion signal.' },
  { name: 'NDATA.OBSERVATION', desc: 'Aggregated sensor observation from data_aggregation.' },
  { name: 'NDATA.RAW_OBSERVATION', desc: 'Raw sensor value from fitiot_adapter or thing.' },
  { name: 'NDATA.REQUEST_DISCOVERY_ALL', desc: 'Dashboard triggers full sensor re-discovery.' },
  { name: 'NDATA.RESPONSE_DISCOVERY_ALL', desc: 'Bulk sensor list in response to re-discovery.' },
  { name: 'tsdiscovery/td/+', desc: 'WoT Thing Descriptions (mDNS mode).' },
];

const HOW_TO_STEPS = [
  {
    n: 1, icon: <Wifi size={16} />, title: 'Connect to a broker', page: 'Home',
    desc: 'Choose fortiss IIoT Lab, FIT IoT-LAB, or enter a custom broker address and port. The dashboard auto-reconnects on refresh.',
  },
  {
    n: 2, icon: <Search size={16} />, title: 'Discover sensors', page: 'Discover',
    desc: 'After connecting, available sensors appear automatically. Use the search bar to filter by name, location, or type.',
  },
  {
    n: 3, icon: <Settings2 size={16} />, title: 'Create a service request', page: 'Services',
    desc: 'Pick a Feature of Interest (e.g. Temperature), optionally a location and unit, then submit. The engine finds matching sensors.',
  },
  {
    n: 4, icon: <Activity size={16} />, title: 'Monitor live data', page: 'Monitor',
    desc: 'Aggregated readings appear in real-time charts. Min/max tracking and multi-sensor grouping are automatic.',
  },
  {
    n: 5, icon: <Bell size={16} />, title: 'Set up alerts', page: 'Alerts',
    desc: 'Define threshold rules in plain English ("Alert when temperature exceeds 30°C"). Fired alerts show in the history panel.',
  },
];

const VERSION_HISTORY = [
  { ver: '6.0', label: '2025 — Web Dashboard + FIT IoT-LAB integration', current: true },
  { ver: '5.x', label: '2024 — React Native mobile app' },
  { ver: '4.x', label: '2023 — Multi-tenant service model' },
  { ver: '3.x', label: '2022 — WoT Thing Description support' },
  { ver: '2.x', label: '2021 — Semantic matchmaking engine v2' },
  { ver: '1.x', label: '2020 — Initial TSMatch prototype' },
];

export default function AboutPage() {
  const [topicsOpen, setTopicsOpen] = useState(false);

  return (
    <div className="page-container">
      <div className="about-page">

        {/* ── Hero ── */}
        <div className="about-hero">
          <div className="about-hero-logo">
            <span className="about-hero-logo-text">TS</span>
          </div>
          <div>
            <h1 className="about-hero-title">TSMatch</h1>
            <p className="about-hero-subtitle">
              IoT Semantic Matchmaking Platform · fortiss GmbH · Munich
            </p>
            <div className="about-hero-badges">
              <span className="about-badge about-badge--blue">v{Constants.constants.version}</span>
              <span className="about-badge about-badge--green">MIT License</span>
              <span className="about-badge about-badge--gray">React + MQTT</span>
              <span className="about-badge about-badge--gray">Neo4j · Python · Node.js</span>
            </div>
          </div>
        </div>

        {/* ── What is TSMatch ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <Info size={20} className="about-section-icon" />
            <h2 className="about-section-title">What is TSMatch?</h2>
          </div>
          <p className="about-body-text">
            TSMatch is an IoT monitoring platform that bridges semantic sensor descriptions with
            real-time data streams. It uses a knowledge graph (Neo4j) and SPARQL-based
            matchmaking to automatically route service requests — like "I need CO₂ readings on
            floor 2" — to the physical sensors that can satisfy them, without any manual wiring.
          </p>
          <p className="about-body-text" style={{ marginTop: 10 }}>
            The platform supports two discovery transports: <strong>Coaty</strong> (MQTT-based
            IoT framework) and <strong>mDNS / WoT Thing Descriptions</strong>. Both modes feed
            the same graph database and matchmaking pipeline.
          </p>
        </div>

        {/* ── How to use ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <GitBranch size={20} className="about-section-icon" />
            <h2 className="about-section-title">How to Use This Dashboard</h2>
          </div>
          <div className="about-steps">
            {HOW_TO_STEPS.map((step) => (
              <div key={step.n} className="about-step-card">
                <div className="about-step-number">{step.n}</div>
                <div className="about-step-body">
                  <div className="about-step-title-row">
                    <span className="about-step-icon">{step.icon}</span>
                    <span className="about-step-title">{step.title}</span>
                    <span className="about-step-page">{step.page}</span>
                  </div>
                  <p className="about-step-desc">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Architecture components ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <Layers size={20} className="about-section-icon" />
            <h2 className="about-section-title">System Components</h2>
          </div>
          <div className="about-components-grid">
            {COMPONENTS.map((c) => (
              <div key={c.title} className="about-component-card">
                <div className="about-component-icon">{c.icon}</div>
                <div className="about-component-body">
                  <div className="about-component-title-row">
                    <span className="about-component-title">{c.title}</span>
                    <span className="about-component-badge">{c.badge}</span>
                  </div>
                  <p className="about-component-desc">{c.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* MQTT topics collapsible */}
          <div className="about-collapsible">
            <button
              className="about-collapsible-trigger"
              onClick={() => setTopicsOpen((o) => !o)}
            >
              MQTT Topics Reference
              {topicsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {topicsOpen && (
              <div className="about-collapsible-body">
                <div className="about-topics">
                  {MQTT_TOPICS.map((t) => (
                    <div key={t.name} className="about-topic-row">
                      <span className="about-topic-name">
                        fortiss-org.TSMATCH.{t.name}
                      </span>
                      <span className="about-topic-desc">{t.desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Tech stack ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <Cpu size={20} className="about-section-icon" />
            <h2 className="about-section-title">Technology Stack</h2>
          </div>
          <div className="about-tech-grid">
            {[
              { name: 'React 18', role: 'UI framework' },
              { name: 'Redux', role: 'State management' },
              { name: 'React Router 6', role: 'Client-side routing' },
              { name: 'Recharts', role: 'Sensor charts' },
              { name: 'MQTT.js 5', role: 'WebSocket MQTT client' },
              { name: 'Vite', role: 'Build tool' },
              { name: 'Lucide React', role: 'Icon library' },
              { name: 'Neo4j', role: 'Knowledge graph' },
              { name: 'Mosquitto', role: 'MQTT broker' },
              { name: 'Coaty', role: 'IoT discovery framework' },
              { name: 'Python 3', role: 'Backend services' },
              { name: 'Node.js', role: 'Thing agent runtime' },
            ].map(({ name, role }) => (
              <div key={name} className="about-tech-pill">
                <span className="about-tech-name">{name}</span>
                <span className="about-tech-role">{role}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── Version history ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <GitBranch size={20} className="about-section-icon" />
            <h2 className="about-section-title">Version History</h2>
          </div>
          <div className="about-version-timeline">
            {VERSION_HISTORY.map(({ ver, label, current }) => (
              <div
                key={ver}
                className={'about-timeline-item' + (current ? ' about-timeline-item--current' : '')}
              >
                <span className="about-timeline-version">{ver}</span>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── License ── */}
        <div className="about-section-card">
          <div className="about-section-header">
            <Shield size={20} className="about-section-icon" />
            <h2 className="about-section-title">License</h2>
          </div>
          <div className="about-license-box">
            <Info size={16} />
            <span>
              Copyright © 2020–2025 fortiss GmbH. Released under the{' '}
              <strong>MIT License</strong>. You are free to use, modify, and distribute this
              software in accordance with the license terms.
            </span>
          </div>
        </div>

      </div>
    </div>
  );
}
