#!/bin/bash
# Change the host machine IP address in all TSMatch .env files.
# Run this script from anywhere — it resolves paths relative to its own location.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ── Detect new IP from the active default network interface ──────────────────
NEW_IP=$(ip addr show "$(ip route | awk '/default/ { print $5 }' | head -n1)" \
  2>/dev/null | grep -oP '(?<=inet )\d+\.\d+\.\d+\.\d+' | head -n1 || true)

if [ -z "$NEW_IP" ]; then
  echo "ERROR: Could not auto-detect local IP address." >&2
  echo "Make sure a default route exists (ip route show)." >&2
  exit 1
fi

# ── Auto-detect old IP from the canonical .env file ─────────────────────────
# thing_discovery is the canonical source — BROKER_URL always holds the machine IP.
CANON_ENV="$SCRIPT_DIR/thing_discovery/.env"
OLD_IP=$(grep -oP '(?<=mqtt://)\d+\.\d+\.\d+\.\d+' "$CANON_ENV" 2>/dev/null | head -n1 || true)

if [ -z "$OLD_IP" ]; then
  echo "Could not auto-detect old IP from $CANON_ENV"
  printf "Enter the old IP address to replace: "
  read -r OLD_IP
fi

echo "Old machine IP : $OLD_IP"
echo "New machine IP : $NEW_IP"
echo ""

if [ "$OLD_IP" = "$NEW_IP" ]; then
  echo "IPs are identical — nothing to do."
  exit 0
fi

printf "Replace %s → %s in all TSMatch .env files? [y/N] " "$OLD_IP" "$NEW_IP"
read -r CONFIRM
if [[ "$CONFIRM" != "y" && "$CONFIRM" != "Y" ]]; then
  echo "Aborted."
  exit 0
fi
echo ""

# ── .env files that carry the machine IP ────────────────────────────────────
# Excludes: broker/.env (no IP), service_registry/.env and thing/robot/.env
# (they point to a fixed external broker, not this machine).
ENV_FILES=(
  "$SCRIPT_DIR/thing_discovery/.env"
  "$SCRIPT_DIR/tsmatch_engine/semantic_matchmaking/.env"
  "$SCRIPT_DIR/tsmatch_engine/data_aggregation/.env"
  "$SCRIPT_DIR/esi/ontology_interface/.env"
  "$SCRIPT_DIR/fitiot_adapter/.env"
  "$SCRIPT_DIR/thing/raspberry_pi/.env"
)

# ── Apply replacements ───────────────────────────────────────────────────────
CHANGED=0
for env_file in "${ENV_FILES[@]}"; do
  if [ ! -f "$env_file" ]; then
    echo "  SKIP (file not found): ${env_file#"$SCRIPT_DIR/"}"
    continue
  fi
  if grep -q "$OLD_IP" "$env_file"; then
    sed -i "s/$OLD_IP/$NEW_IP/g" "$env_file"
    echo "  UPDATED : ${env_file#"$SCRIPT_DIR/"}"
    CHANGED=$((CHANGED + 1))
  else
    echo "  UNCHANGED (IP not present): ${env_file#"$SCRIPT_DIR/"}"
  fi
done

echo ""
if [ "$CHANGED" -gt 0 ]; then
  echo "Done. Updated $CHANGED file(s): $OLD_IP → $NEW_IP"
  echo "Restart TSMatch services for changes to take effect."
else
  echo "Done. No files needed updating (IP was not found in any of them)."
fi
