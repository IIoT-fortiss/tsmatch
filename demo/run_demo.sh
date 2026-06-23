#!/usr/bin/env bash
# TSMatch Demo Video Recorder
#
# Dashboard and broker are expected to be running on 10.0.32.39.
#
# Usage:
#   ./run_demo.sh
#   DEMO_HEADLESS=true ./run_demo.sh   # headless (needs Xvfb: xvfb-run ./run_demo.sh)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "→ Installing demo dependencies…"
npm install --silent

echo "→ Installing Playwright Chromium browser (skipped if already present)…"
npx playwright install chromium

echo "→ Recording demo against http://10.0.32.39:5173 …"
node record_demo.js

echo ""
echo "Done! Video saved to: $SCRIPT_DIR/output/"
ls -lh "$SCRIPT_DIR/output/" 2>/dev/null || true
