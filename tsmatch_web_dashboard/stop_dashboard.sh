#!/bin/bash
# Stop the TSMatch Web Dashboard.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_FILE="$SCRIPT_DIR/.dashboard.pid"

if [ ! -f "$PID_FILE" ]; then
  echo "$(date -u): Dashboard is not running (no PID file found)."
  exit 0
fi

PID=$(cat "$PID_FILE")

if kill -0 "$PID" 2>/dev/null; then
  echo "$(date -u): Stopping dashboard (PID $PID)..."
  kill "$PID"
  # Wait up to 5 s for clean exit, then force-kill
  for i in 1 2 3 4 5; do
    sleep 1
    kill -0 "$PID" 2>/dev/null || break
  done
  if kill -0 "$PID" 2>/dev/null; then
    kill -9 "$PID"
  fi
  rm -f "$PID_FILE"
  echo "$(date -u): Dashboard stopped."
else
  echo "$(date -u): Process $PID is not running. Cleaning up stale PID file."
  rm -f "$PID_FILE"
fi
