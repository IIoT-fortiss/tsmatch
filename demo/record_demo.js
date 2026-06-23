/**
 * TSMatch Demo Video Recorder
 *
 * Drives the TSMatch web dashboard through the full demo sequence and saves
 * a video to ./output/tsmatch_demo.webm (then converts to MP4 if ffmpeg is available).
 *
 * Prerequisites:
 *   1. npm install              (inside this demo/ directory)
 *   2. npx playwright install chromium
 *   Dashboard and broker are expected to be running on 10.0.32.39.
 *
 * Usage:
 *   node record_demo.js
 *
 * Environment overrides:
 *   DEMO_DASHBOARD_URL   default: http://10.0.32.39:5173
 *   DEMO_BROKER_HOST     default: 10.0.32.39
 *   DEMO_BROKER_PORT     default: 9001
 *   DEMO_BROKER_USER     default: tsmatchdemouser
 *   DEMO_BROKER_PASS     default: tsmatchdemouser
 *   DEMO_HEADLESS        set to "true" to hide the browser window (needs Xvfb on Linux)
 */

import { chromium } from 'playwright';
import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Config ─────────────────────────────────────────────────────────────────────

const DASHBOARD_URL  = process.env.DEMO_DASHBOARD_URL || 'http://10.0.32.39:5173';
const BROKER_HOST    = process.env.DEMO_BROKER_HOST   || '10.0.32.39';
const BROKER_PORT    = process.env.DEMO_BROKER_PORT   || '9001';
const BROKER_USER    = process.env.DEMO_BROKER_USER   || 'tsmatchdemouser';
const BROKER_PASS    = process.env.DEMO_BROKER_PASS   || 'tsmatchdemouser';
const HEADLESS       = process.env.DEMO_HEADLESS === 'true';

const OUTPUT_DIR     = path.join(__dirname, 'output');
const FINAL_VIDEO    = path.join(OUTPUT_DIR, 'tsmatch_demo.mp4');

// ── Helpers ────────────────────────────────────────────────────────────────────

function ensureOutputDir() {
  if (!existsSync(OUTPUT_DIR)) mkdirSync(OUTPUT_DIR, { recursive: true });
}

/** Inject or update a bottom-of-screen annotation overlay. */
async function annotate(page, text) {
  await page.evaluate((msg) => {
    let el = document.getElementById('__demo_annotation__');
    if (!el) {
      el = document.createElement('div');
      el.id = '__demo_annotation__';
      el.style.cssText = [
        'position:fixed',
        'bottom:28px',
        'left:50%',
        'transform:translateX(-50%)',
        'background:rgba(10,10,20,0.82)',
        'color:#fff',
        'padding:10px 28px',
        'border-radius:10px',
        'font-family:system-ui,sans-serif',
        'font-size:15px',
        'font-weight:600',
        'letter-spacing:0.3px',
        'z-index:2147483647',
        'pointer-events:none',
        'box-shadow:0 4px 20px rgba(0,0,0,0.4)',
        'border:1px solid rgba(255,255,255,0.12)',
        'white-space:nowrap',
        'transition:opacity 0.3s',
      ].join(';');
      document.body.appendChild(el);
    }
    el.style.opacity = '0';
    el.textContent = msg;
    // Fade in
    requestAnimationFrame(() => { el.style.opacity = '1'; });
  }, text);
  await page.waitForTimeout(200);
}

/** Remove the annotation overlay. */
async function clearAnnotation(page) {
  await page.evaluate(() => {
    const el = document.getElementById('__demo_annotation__');
    if (el) el.remove();
  });
}

/** Show annotation for `ms` milliseconds, then clear. */
async function showAnnotation(page, text, ms = 3000) {
  await annotate(page, text);
  await page.waitForTimeout(ms);
  await clearAnnotation(page);
  await page.waitForTimeout(400);
}

/** Navigate via sidebar NavLink. */
async function navTo(page, href) {
  await page.click(`.sidebar-nav-item[href="${href}"]`);
  await page.waitForTimeout(600);
}

/** Wait for element, return true if found within timeout. */
async function maybeWaitFor(page, selector, timeout = 5000) {
  try {
    await page.waitForSelector(selector, { timeout });
    return true;
  } catch {
    return false;
  }
}

// ── Demo scenes ────────────────────────────────────────────────────────────────

async function sceneHome(page) {
  await page.goto(DASHBOARD_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);

  await showAnnotation(page, 'TSMatch Web Dashboard  ·  IoT Service Matchmaking', 2500);
  await showAnnotation(page, 'Three broker presets: fortiss IIoT Lab · FIT IoT-LAB · Custom', 2500);

  // Show discovery mode panel by scrolling
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: 'smooth' }));
  await page.waitForTimeout(1000);
  await showAnnotation(page, 'Discovery Mode: Coaty (default) or mDNS/WoT TD (zero-config)', 2500);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(500);

  // Connect using IIoT Lab preset
  await annotate(page, 'Connecting to fortiss IIoT Lab broker…');
  await page.click('button:has-text("Connect to IIoT Lab")');
  await page.waitForTimeout(3500);
  await clearAnnotation(page);

  // Check if connected
  const connected = await maybeWaitFor(page, '.sidebar-status--connected', 3000);
  if (connected) {
    await showAnnotation(page, 'Connected ✓  MQTT over WebSocket (port 9001)', 2000);
  } else {
    await showAnnotation(page, '(Broker not reachable in this environment — continuing demo)', 2000);
  }
}

async function sceneDiscover(page) {
  await navTo(page, '/discover');
  await showAnnotation(page, 'Discover — Real-time sensor grid over MQTT discovery topics', 2500);

  // Wait up to 8 s for sensors to populate
  const hasSensors = await maybeWaitFor(page, '.device-card', 8000);

  if (hasSensors) {
    await showAnnotation(page, 'FIT IoT-LAB M3 nodes pre-registered on startup — stale entries cleaned on every reconnect', 2500);

    // Search filter demo
    await page.fill('.search-input', 'temp');
    await page.waitForTimeout(1200);
    await showAnnotation(page, 'Search filter — type to narrow sensors', 1800);
    await page.fill('.search-input', '');
    await page.waitForTimeout(800);

    // Click first card to show detail modal
    await page.click('.device-card .device-card-action:has-text("Details")');
    await maybeWaitFor(page, '.modal', 2000);
    await showAnnotation(page, 'Device detail modal — ID, location, unit, source', 2500);
    const modalClose = await page.$('.modal-close');
    if (modalClose) await modalClose.click();
    await page.waitForTimeout(600);
  } else {
    // Show Refresh button in action
    await showAnnotation(page, 'Waiting for sensor announcements on MQTT discovery topic…', 2000);
    await page.click('button:has-text("Refresh")');
    await page.waitForTimeout(2000);
    await showAnnotation(page, 'Sensors pre-registered as soon as experiment reaches Running state', 2500);
  }
}

async function sceneServices(page) {
  await navTo(page, '/services');
  await showAnnotation(page, 'Services — create monitoring requests via natural language or manual form', 2500);

  // ── Request 1: full name via NL ─────────────────────────────────────────────
  const nlInput = await page.$('input[placeholder*="monitor temperature"]');
  if (nlInput) {
    await nlInput.click();
    await nlInput.fill('Monitor temperature in the testbed');
    await page.waitForTimeout(500);
    await page.click('button:has-text("Parse")');
    await page.waitForTimeout(1200);
    await showAnnotation(page, 'NL parsed → Feature: Temperature · Unit: °C', 2500);
  } else {
    // Fallback: fill manual form directly
    await page.fill('#featureOfInterest', 'Temperature');
    await page.fill('#unitOfMeasurement', '°C');
    await showAnnotation(page, 'Feature: Temperature · Unit: °C', 2000);
  }

  await annotate(page, 'Submitting Temperature request…');
  await page.click('button:has-text("Submit Request")');
  await page.waitForTimeout(1500);
  await clearAnnotation(page);
  await showAnnotation(page, 'Request published on TOPIC_SERVICE_REQUEST → data_aggregation finds matching sensors', 2200);

  // ── Request 2: abbreviation "temp" — ontology leaf matching demo ────────────
  await page.waitForTimeout(600);
  await showAnnotation(page, 'Ontology leaf matching: abbreviations like "temp" resolve to "Temperature" automatically', 2800);

  await page.click('#featureOfInterest');
  await page.fill('#featureOfInterest', 'temp');
  await page.fill('#unitOfMeasurement', '°C');
  await page.waitForTimeout(800);
  await showAnnotation(page, '"temp" → substring match in QuantityKind hierarchy → resolved to "Temperature"', 2500);

  await annotate(page, 'Submitting "temp" request — same sensors will be matched via ontology…');
  await page.click('button:has-text("Submit Request")');
  await page.waitForTimeout(1500);
  await clearAnnotation(page);

  // ── Show active requests list ────────────────────────────────────────────────
  const hasRequests = await maybeWaitFor(page, '.request-item', 2000);
  if (hasRequests) {
    await showAnnotation(page, 'Both requests active — Temperature and temp map to the same sensor group', 2500);
  }

  // Wait for data_aggregation to match sensors and for first observations to queue up
  await annotate(page, 'Engine matching sensors and streaming first observations…');
  await page.waitForTimeout(15000);
  await clearAnnotation(page);
}

async function sceneMonitor(page) {
  await navTo(page, '/monitor');
  await showAnnotation(page, 'Monitor — live Temperature sensor cards with time-series charts', 2500);

  // Show the "waiting" spinner state (if engine hasn't responded yet)
  const hasWaiting = await maybeWaitFor(page, '.sensor-waiting', 4000);
  if (hasWaiting) {
    await showAnnotation(page, 'Engine matching service request to sensors — first observations arriving…', 2500);
  }

  // Wait up to 60 s for the first observation to materialise
  await annotate(page, 'Waiting for live Temperature observations from FIT IoT-LAB M3 nodes…');
  const hasCards = await maybeWaitFor(page, '.sensor-stat--current .sensor-stat-value', 60000);
  await clearAnnotation(page);
  await page.waitForTimeout(400);

  if (hasCards) {
    // ── Stats overview ──────────────────────────────────────────────────────
    await showAnnotation(page, 'Live Temperature observation — current · min · max per matched sensor', 2500);
    await showAnnotation(page, 'Both "Temperature" and "temp" requests resolved to the same sensor group', 2500);

    // Let a few more updates arrive so the chart has visible data points
    await page.waitForTimeout(4000);

    // ── Walk through each sensor card ───────────────────────────────────────
    const cards = await page.$$('.sensor-card');
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];

      // Scroll card into view
      await card.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);

      // Read card title for annotation
      const titleEl = await card.$('.sensor-card-title');
      const locationEl = await card.$('.sensor-card-location');
      const title = titleEl ? await titleEl.textContent() : `Sensor ${i + 1}`;
      const location = locationEl ? await locationEl.textContent() : '';

      const sensorCountEl = await card.$('.sensor-chart-sensor-count');
      if (sensorCountEl) {
        const countText = await sensorCountEl.textContent();
        await showAnnotation(page, `${title}${location ? '  ·  ' + location : ''} — ${countText.trim()}`, 2000);
      } else {
        await showAnnotation(page, `${title}${location ? '  ·  ' + location : ''}`, 2000);
      }

      // ── Chart interaction ────────────────────────────────────────────────
      const chartSection = await card.$('.sensor-chart-section');
      if (chartSection) {
        // Cycle through time-range buttons: 1h → 24h → 7d → All
        const timeRangeBtns = await card.$$('.time-range-btn');
        const labels = ['1 h window', '24 h window', '7 day window', 'All data'];
        for (let t = 0; t < timeRangeBtns.length; t++) {
          await timeRangeBtns[t].click();
          await page.waitForTimeout(700);
          await showAnnotation(page, `Chart time range: ${labels[t] || ''}`, 1200);
        }
        // Leave on "1h" for a live feel
        if (timeRangeBtns.length > 0) await timeRangeBtns[0].click();
        await page.waitForTimeout(500);
      } else {
        // Chart is collapsed — toggle it open
        const toggleBtn = await card.$('.btn-icon');
        if (toggleBtn) {
          await toggleBtn.click();
          await page.waitForTimeout(800);
          const chartNow = await card.$('.sensor-chart-section');
          if (chartNow) {
            await showAnnotation(page, 'Recharts line chart — expandable per sensor card', 2000);
            const timeRangeBtns = await card.$$('.time-range-btn');
            for (const btn of timeRangeBtns) {
              await btn.click();
              await page.waitForTimeout(600);
            }
            if (timeRangeBtns.length > 0) await timeRangeBtns[0].click();
          }
        }
      }

      await page.waitForTimeout(600);
    }

    // Scroll back to top
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    await page.waitForTimeout(800);

    // ── Let more live updates arrive ─────────────────────────────────────────
    await showAnnotation(page, 'Observations stream in at the configured update frequency…', 3000);
    await page.waitForTimeout(4000); // accumulate more data points on chart

    // ── Sort demonstration ───────────────────────────────────────────────────
    for (const [value, label] of [['type', 'by type'], ['alphabetical', 'alphabetically'], ['newest', 'by newest'], ['lastUpdated', 'by last updated']]) {
      await page.selectOption('.sort-select', value);
      await page.waitForTimeout(600);
      await showAnnotation(page, `Cards sorted ${label}`, 1200);
    }

    // ── Refresh button ───────────────────────────────────────────────────────
    await page.click('button:has-text("Refresh")');
    await showAnnotation(page, 'Refresh re-triggers sensor discovery and re-fetches observations', 2000);
    await page.waitForTimeout(1500);

  } else {
    // Broker reachable but observations not yet in — show the waiting UI
    await showAnnotation(page, 'Sensor cards appear here as Temperature observations arrive over MQTT', 3000);
    await showAnnotation(page, 'Each card: current · min · max + expandable Recharts line chart', 3000);
    await showAnnotation(page, '"temp" request resolves via ontology leaf matching to the same sensors', 3000);
  }
}

async function sceneAlerts(page) {
  await navTo(page, '/alerts');
  await showAnnotation(page, 'Alerts — define threshold rules and track fired alert history', 2500);

  // Stats row overview
  await page.waitForTimeout(800);
  await showAnnotation(page, 'Stats: Active Rules · Total Fired · Unacknowledged count', 2000);

  // NL example chip — pick the first one
  const chip = await page.$('.alerts-nl-chip');
  if (chip) {
    await showAnnotation(page, 'Natural language alert rule authoring', 1500);
    await chip.click();
    await page.waitForTimeout(800);
    await showAnnotation(page, 'NL parsed → Feature · Condition · Threshold · Severity', 2500);
  } else {
    // Fallback: type manually
    await page.fill('.alerts-nl-textarea', 'Alert if temperature is above 30°C');
    await page.click('button:has-text("Parse")');
    await page.waitForTimeout(800);
    await showAnnotation(page, 'NL parsed → Feature · Condition · Threshold · Severity', 2500);
  }

  // Severity buttons
  const severityBtns = await page.$$('.alerts-severity-btn');
  for (const btn of severityBtns) {
    await btn.click();
    await page.waitForTimeout(400);
  }
  // Leave on "warning"
  const warnBtn = await page.$('.alerts-severity-btn--warning');
  if (warnBtn) await warnBtn.click();
  await page.waitForTimeout(400);
  await showAnnotation(page, 'Severity levels: Info · Warning · Critical', 1800);

  // Submit the rule
  const addBtn = await page.$('button:has-text("Add Rule")');
  if (addBtn) {
    const isDisabled = await addBtn.isDisabled();
    if (!isDisabled) {
      await addBtn.click();
      await page.waitForTimeout(1000);
      await showAnnotation(page, 'Alert rule added — engine will fire when threshold is crossed', 2000);
    }
  }

  // Show rule in the list
  const hasRule = await maybeWaitFor(page, '.alerts-rule-item', 2000);
  if (hasRule) {
    await showAnnotation(page, 'Rules list — mute or delete individual rules', 2000);

    // Demonstrate mute toggle
    const muteBtn = await page.$('.btn-icon[title="Mute"],.btn-icon[title="Unmute"]');
    if (muteBtn) {
      await muteBtn.click();
      await page.waitForTimeout(500);
      await muteBtn.click();
      await page.waitForTimeout(400);
    }
  }

  // Alert history section
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'smooth' }));
  await page.waitForTimeout(800);

  const hasHistory = await maybeWaitFor(page, '.alerts-entry', 2000);
  if (hasHistory) {
    await showAnnotation(page, 'Alert History — every fired event with timestamp and sensor value', 2500);

    // Cycle filter buttons
    for (const label of ['Unacknowledged', 'Critical', 'Warning', 'All']) {
      const btn = await page.$(`button:has-text("${label}")`);
      if (btn) {
        await btn.click();
        await page.waitForTimeout(500);
        await showAnnotation(page, `Filter: ${label}`, 1000);
      }
    }

    // Acknowledge all
    const ackAllBtn = await page.$('button:has-text("Ack All")');
    if (ackAllBtn) {
      await ackAllBtn.click();
      await page.waitForTimeout(600);
      await showAnnotation(page, 'Ack All — marks every unacknowledged alert as reviewed', 1800);
    }
  } else {
    await showAnnotation(page, 'Alert History — fired events appear here as sensor readings cross thresholds', 2500);
  }

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(500);
}

async function sceneNeo4j(page) {
  // Quick glimpse of the Neo4j browser tab (open in a new tab so we stay in context)
  const neo4jUrl = `http://${BROKER_HOST.replace('10.0.32.39', 'localhost')}:7474`;
  try {
    await page.goto(neo4jUrl, { waitUntil: 'domcontentloaded', timeout: 5000 });
    await page.waitForTimeout(1500);
    await showAnnotation(page, 'Neo4j Browser — knowledge graph: Things · Sensors · Ontology · Requests', 3000);
  } catch {
    // Neo4j not reachable — skip
  }
  // Return to dashboard
  await page.goto(DASHBOARD_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
}

async function sceneAbout(page) {
  await navTo(page, '/about');
  await page.waitForTimeout(1000);
  await showAnnotation(page, 'TSMatch v6.2.0 · fortiss GmbH · MIT License', 2500);
}

// ── Main ───────────────────────────────────────────────────────────────────────

async function main() {
  ensureOutputDir();

  console.log('Starting TSMatch demo recorder…');
  console.log('  Dashboard:', DASHBOARD_URL);
  console.log('  Broker:   ', `${BROKER_HOST}:${BROKER_PORT}`);
  console.log('  Output:   ', FINAL_VIDEO);
  console.log('');

  const browser = await chromium.launch({
    headless: HEADLESS,
    slowMo: 80,
    args: ['--window-size=1280,800', '--window-position=0,0', '--no-sandbox'],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: {
      dir: OUTPUT_DIR,
      size: { width: 1280, height: 800 },
    },
  });

  const page = await context.newPage();

  try {
    await sceneHome(page);
    await sceneDiscover(page);
    await sceneServices(page);
    await sceneMonitor(page);
    await sceneAlerts(page);
    await sceneAbout(page);

    await showAnnotation(page, 'TSMatch v6.3.0 — end-to-end IoT service matchmaking  ·  fortiss GmbH', 3000);
    await page.waitForTimeout(1000);

    console.log('Demo complete. Closing browser…');
  } catch (err) {
    console.error('Demo error:', err.message);
  } finally {
    const videoPath = await page.video()?.path();
    await context.close();
    await browser.close();

    if (videoPath) {
      console.log('\nRaw video saved:', videoPath);
      // Convert to MP4 if ffmpeg is available
      try {
        execSync(`ffmpeg -y -i "${videoPath}" -c:v libx264 -crf 22 -preset fast "${FINAL_VIDEO}"`, {
          stdio: 'inherit',
        });
        console.log('MP4 saved:', FINAL_VIDEO);
      } catch {
        console.log('ffmpeg not found — raw .webm video is at:', videoPath);
        console.log('To convert manually: ffmpeg -i <input.webm> -c:v libx264 tsmatch_demo.mp4');
      }
    }
  }
}

main();
