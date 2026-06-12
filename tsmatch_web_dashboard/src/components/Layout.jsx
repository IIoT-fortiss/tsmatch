/**
 * Layout component — sidebar navigation + main content area.
 */

import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Home,
  Search,
  Settings2,
  Activity,
  Wifi,
  WifiOff,
  MessageSquare,
  Bell,
  Info,
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Home', Icon: Home, exact: true },
  { to: '/discover', label: 'Discover', Icon: Search },
  { to: '/services', label: 'Services', Icon: Settings2 },
  { to: '/monitor', label: 'Monitor', Icon: Activity },
  { to: '/ask', label: 'Do a Request', Icon: MessageSquare },
  { to: '/alerts', label: 'Alerts', Icon: Bell },
  { to: '/about', label: 'About', Icon: Info },
];

const PAGE_TITLES = {
  '/': 'Home',
  '/discover': 'Discover Sensors',
  '/services': 'Service Requests',
  '/monitor': 'Live Monitor',
  '/ask': 'Do a Request',
  '/alerts': 'Alerts',
  '/about': 'About TSMatch',
};

export default function Layout({ children }) {
  const connected = useSelector((state) => state.broker.connected);
  const unacknowledged = useSelector(
    (state) => (state.alert?.history || []).filter((h) => !h.acknowledged).length
  );
  const location = useLocation();
  const pageTitle = PAGE_TITLES[location.pathname] || 'TSMatch';

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <span className="sidebar-logo-icon">TS</span>
            <span className="sidebar-logo-text">Match</span>
          </div>
          <p className="sidebar-subtitle">IoT Dashboard</p>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ to, label, Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                'sidebar-nav-item' + (isActive ? ' sidebar-nav-item--active' : '')
              }
            >
              <Icon size={18} />
              <span>{label}</span>
              {to === '/alerts' && unacknowledged > 0 && (
                <span className="sidebar-alert-badge">{unacknowledged}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className={'sidebar-status' + (connected ? ' sidebar-status--connected' : ' sidebar-status--disconnected')}>
            <span className="sidebar-status-dot" />
            <span className="sidebar-status-text">
              {connected ? 'Connected' : 'Disconnected'}
            </span>
            {connected ? (
              <Wifi size={14} className="sidebar-status-icon" />
            ) : (
              <WifiOff size={14} className="sidebar-status-icon" />
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="main-wrapper">
        {/* Top bar */}
        <header className="topbar">
          <h1 className="topbar-title">{pageTitle}</h1>
          <div className={'topbar-badge' + (connected ? ' topbar-badge--connected' : ' topbar-badge--disconnected')}>
            <span className="topbar-badge-dot" />
            {connected ? 'Live' : 'Offline'}
          </div>
        </header>

        {/* Page content */}
        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
