#!/usr/bin/env bash
# MedLink presentation demo: one command starts the Firebase emulators, the Flask assessment
# service and the web app, then seeds one synthetic patient. Local only: no real Firebase
# project, no billing, synthetic data. Ctrl+C stops everything this script started.
#
#   scripts/demo.sh          this computer only   -> http://127.0.0.1:5186
#   scripts/demo.sh --lan    also phones/laptops on the same Wi-Fi (plain HTTP) -> http://<lan-ip>:5199
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
logs="$root/.data/demo"; mkdir -p "$logs"
mode="local"; [ "${1:-}" = "--lan" ] && mode="lan"
pids=()
cleanup() { trap - INT TERM EXIT; echo; echo "Stopping the demo..."; for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done; wait 2>/dev/null || true; }
trap cleanup INT TERM EXIT
need() { command -v "$1" >/dev/null || { echo "Missing $1. $2" >&2; exit 1; }; }
need node "Install Node.js 20+."; need nc "Install netcat (nc)."; need python3 "Install Python 3.12."; need firebase "Install the Firebase CLI (npm i -g firebase-tools)."; need java "Install a Java 21 runtime (needed by the Firestore emulator)."
# Preflight before starting anything: the verified UCI data must be present (venv and model are made below).
python3 "$root/ai-service/bootstrap.py" --check-data || exit 1
for port in 9099 8080 9199 5187 5186 5199; do
  if nc -z 127.0.0.1 "$port" 2>/dev/null; then echo "Port $port is already in use. Stop the other MedLink servers first." >&2; exit 1; fi
done
wait_port() { for _ in $(seq 1 90); do nc -z "${2:-127.0.0.1}" "$1" 2>/dev/null && return 0; sleep 1; done; echo "Timed out waiting for port $1 (see $logs)." >&2; exit 1; }

# 1. Firebase emulators (fresh, empty state every run)
echo "1/4 Starting Firebase emulators (auth, firestore, storage; project demo-medlink)..."
(cd "$root" && exec firebase emulators:start --project demo-medlink --only auth,firestore,storage) > "$logs/emulators.log" 2>&1 &
pids+=($!)
wait_port 9099; wait_port 8080; wait_port 9199

# 2. Flask assessment service (loopback only)
echo "2/4 Starting the Flask assessment service on 127.0.0.1:5187..."
py="$root/ai-service/.venv/bin/python"
if [ ! -x "$py" ]; then
  echo "    First run: creating ai-service/.venv (needs internet once for pip)."
  "$(command -v python3.12 || command -v python3)" "$root/ai-service/bootstrap.py" --venv
fi
if [ ! -f "$root/ai-service/artifacts/random-forest.joblib" ]; then
  echo "    First run: training the research model (verified UCI data required, see docs/DEMO.md)."
  "$py" "$root/ai-service/bootstrap.py" --train > "$logs/train.log" 2>&1 || { cat "$logs/train.log" >&2; exit 1; }
fi
"$py" "$root/ai-service/bootstrap.py" --check
(cd "$root/ai-service" && exec "$py" app.py) > "$logs/flask.log" 2>&1 &
pids+=($!)
wait_port 5187

# 3. Synthetic demo data
echo "3/4 Seeding the synthetic demo patient, emergency profile and sample PDF..."
[ -d "$root/frontend/node_modules" ] || (cd "$root/frontend" && npm ci)
if [ "$mode" = "lan" ]; then
  ip="${MEDLINK_LAN_IP:-$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}')}"
  [ -n "$ip" ] || { echo "No LAN IP found. Set MEDLINK_LAN_IP." >&2; exit 1; }
  base="http://$ip:5199"
  echo "    WARNING: --lan exposes the emulators and Flask to every device on this Wi-Fi."
  echo "    Synthetic data only. Use a trusted network, never public Wi-Fi."
else
  base="http://127.0.0.1:5186"
fi
seed="$(MEDLINK_DEMO_WIPE=1 MEDLINK_DEMO_BASE="$base" node "$root/scripts/demo/seed.mjs")"
echo "    $seed" | sed -E 's/"emergencyLink":"[^"]*"/"emergencyLink":"(see below)"/'

# 4. Web app
echo "4/4 Starting the web app..."
if [ "$mode" = "lan" ]; then
  (cd "$root/frontend" && MEDLINK_STAGING_HOST="$ip" VITE_FIREBASE_EMULATORS=true VITE_EMULATOR_PROXY=true exec npx vite --config vite.staging.config.js) > "$logs/vite.log" 2>&1 &
  pids+=($!); wait_port 5199 "$ip"
else
  (cd "$root/frontend" && VITE_FIREBASE_EMULATORS=true exec npx vite --port 5186 --strictPort) > "$logs/vite.log" 2>&1 &
  pids+=($!); wait_port 5186
fi
link="$(printf '%s' "$seed" | sed -E 's/.*"emergencyLink":"([^"]*)".*/\1/')"
cat <<INFO

MedLink demo is running (synthetic data, local emulators, no billing).
  App:               $base/login
  Demo login:        demo.patient@example.test  (password in docs/DEMO.md)
  Second account:    demo.other@example.test    (for the privacy check)
  Emergency link:    $link
                     (synthetic token; open it in a private/signed-out window)
  Logs:              $logs
Press Ctrl+C to stop everything.
INFO
wait
