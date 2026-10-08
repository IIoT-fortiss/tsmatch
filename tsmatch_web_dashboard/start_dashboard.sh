#!/bin/bash
# Start the TSMatch Web Dashboard (Vite preview server).
# Builds the app first, then serves it on port 4173.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$SCRIPT_DIR/.dashboard.pid"
LOG_FILE="$SCRIPT_DIR/dashboard.log"
PORT=4173

# ── Already running? ─────────────────────────────────────────────────────────
if [ -f "$PID_FILE" ] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "$(date -u): Dashboard is already running (PID $(cat "$PID_FILE"))."
  echo "$(date -u): http://localhost:$PORT"
  exit 0
fi

cd "$SCRIPT_DIR"

# ── Install dependencies if missing ──────────────────────────────────────────
if [ ! -d "node_modules" ]; then
  echo "$(date -u): Installing npm dependencies..."
  npm install
fi

# ── Build ─────────────────────────────────────────────────────────────────────
echo "$(date -u): Building dashboard..."
npm run build

# ── Start preview server in background ───────────────────────────────────────
echo "$(date -u): Starting dashboard on port $PORT..."
nohup node node_modules/.bin/vite preview --port "$PORT" --host 0.0.0.0 > "$LOG_FILE" 2>&1 &
echo $! > "$PID_FILE"

sleep 1

if kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  echo "$(date -u): Dashboard started (PID $(cat "$PID_FILE"))."
  echo "$(date -u): http://localhost:$PORT"
  echo "$(date -u): Logs: $LOG_FILE"
else
  echo "$(date -u): ERROR — Dashboard failed to start. See $LOG_FILE for details." >&2
  rm -f "$PID_FILE"
  exit 1
fi
