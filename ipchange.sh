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
# esi/ontology_interface is the canonical source: it runs in Docker bridge mode
# and always stores the real machine IP (not 127.0.0.1).
CANON_ENV="$SCRIPT_DIR/esi/ontology_interface/.env"
OLD_IP=$(grep -oP '(?<=NEO4J_HOST=)\d+\.\d+\.\d+\.\d+' "$CANON_ENV" 2>/dev/null | head -n1 || true)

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

# ── Files that carry the machine IP ─────────────────────────────────────────
# Services running with --network host use 127.0.0.1 and are excluded here:
#   fitiot_adapter, data_aggregation, semantic_matchmaking, thing_discovery
# Services in Docker bridge mode still need the real IP:
#   esi/ontology_interface  (exposed on -p 3003/3004, bridge networking)
# WoT Thing Descriptions are external-facing documents and need the real IP
# for outside consumers (WoT clients, dashboards on other machines).
# Excluded intentionally — thing/raspberry_pi/.env holds the BROKER IP (10.0.32.39),
# not this machine's IP; replacing it would break things running on other hosts.
ENV_FILES=(
  "$SCRIPT_DIR/esi/ontology_interface/.env"
  "$SCRIPT_DIR/fitiot_adapter/wot/m3-103.td.json"
  "$SCRIPT_DIR/fitiot_adapter/wot/m3-104.td.json"
  "$SCRIPT_DIR/fitiot_adapter/wot/m3-105.td.json"
  "$SCRIPT_DIR/fitiot_adapter/wot/m3-106.td.json"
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
