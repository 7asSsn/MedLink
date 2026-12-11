#!/usr/bin/env bash
# Local LAN staging: run MedLink against the Firebase emulators with synthetic data and open it from
# phones on the same Wi-Fi. Nothing here touches a real Firebase project.
# Prerequisite (separate terminal, repo root):
#   firebase emulators:start --project demo-medlink --only auth,firestore,storage
# Usage: scripts/staging-lan.sh [lan-ip]
set -euo pipefail
cd "$(dirname "$0")/../frontend"
ip="${1:-$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')}"
[ -n "$ip" ] || { echo "Could not detect a LAN IP; pass it as the first argument." >&2; exit 1; }
for port in 9099 8080 9199; do
  nc -z 127.0.0.1 "$port" 2>/dev/null || { echo "Emulator port $port is not running. Start the Firebase emulators first." >&2; exit 1; }
done
echo "MedLink LAN staging (emulators, synthetic data only)"
echo "  Patient app on your phone or computer: http://$ip:5199/account"
echo "  Emergency links generated there open on any phone on this Wi-Fi."
echo "  HTTP only: Web NFC writing, scanning and the clipboard need HTTPS and are unavailable here."
echo "Press Ctrl+C to stop."
MEDLINK_STAGING_HOST="$ip" VITE_FIREBASE_EMULATORS=true VITE_EMULATOR_PROXY=true \
  exec npx vite --config vite.staging.config.js
