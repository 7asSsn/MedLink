#!/usr/bin/env bash
# Runs the whole browser suite the way CI does: fresh Firebase emulators (project demo-medlink),
# the Flask assessment service, the Vite app and the Pages-mode Vite app, then Playwright.
# Local and synthetic only. It never stops or wipes servers it did not start: if a port is
# taken it exits. Everything it starts is stopped when it finishes.
#
#   scripts/test-stack.sh                 CI ports: auth 9099, firestore 8080, storage 9199,
#                                         Flask 5187, Vite 5188, Pages Vite 5190
#   MEDLINK_STACK=alt scripts/test-stack.sh
#                                         the same stack on ports that sit next to a running
#                                         dev/demo stack (every port +300: 9399, 8380, ...). Vite allows one
#                                         dev server per project folder: run it from another copy (for example
#                                         the extracted source package) if a dev server already runs here.
#   MEDLINK_PORT_OFFSET=700 scripts/test-stack.sh   any other offset
#   scripts/test-stack.sh tests/nfc.spec.js   extra arguments go to the main Playwright run
#   MEDLINK_WORKERS=2 scripts/test-stack.sh   fewer parallel browsers on a busy machine
#   MEDLINK_PAGES_ONLY=1 scripts/test-stack.sh only the Pages-preview cases
#   MEDLINK_REHEARSE=1 scripts/test-stack.sh    seed the demo patient and run scripts/demo/rehearse.mjs (no running demo needed)
#
# Results (JSON + line output) go to $MEDLINK_RESULTS (default .data/test-stack/<timestamp>).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
# MEDLINK_PORT_OFFSET=N shifts every port by N (any free range); MEDLINK_STACK=alt is offset 300.
off="${MEDLINK_PORT_OFFSET:-0}"; [ "${MEDLINK_STACK:-ci}" = alt ] && off="${MEDLINK_PORT_OFFSET:-300}"
AUTH=$((9099+off)) FS=$((8080+off)) ST=$((9199+off)) HUB=$((4400+off)) LOG=$((4500+off)) WS=$((9150+off))
AI=$((5187+off)) WEB=$((5188+off)) PAGES=$((5190+off))
results="${MEDLINK_RESULTS:-$root/.data/test-stack/$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$results"
py="${MEDLINK_PYTHON:-$root/ai-service/.venv/bin/python}"

need() { command -v "$1" >/dev/null || { echo "Missing $1. $2" >&2; exit 1; }; }
need node "Install Node.js 20+."; need firebase "Install the Firebase CLI (npm i -g firebase-tools)."
need java "Install a Java 21 runtime (Firestore emulator)."; need curl "Install curl."
[ -x "$py" ] || { echo "No Python environment at $py. Run: python3 ai-service/bootstrap.py --venv" >&2; exit 1; }
[ -d "$root/frontend/node_modules" ] || { echo "Run npm ci in frontend/ first." >&2; exit 1; }
"$py" "$root/ai-service/bootstrap.py" --check || exit 1
for port in $AUTH $FS $ST $HUB $LOG $WS $AI $WEB $PAGES; do
  if { command -v lsof >/dev/null && lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; } ||
     (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Port $port is already in use. Stop that server or pick another MEDLINK_PORT_OFFSET." >&2; exit 1
  fi
done

# A private temp directory: the Storage emulator keeps uploaded blobs under $TMPDIR/firebase, and a
# second emulator stack sharing that folder deletes it when it stops (uploads then fail with 500).
TMPDIR="$(mktemp -d)"; export TMPDIR
# A throwaway firebase.json with this run's ports and the repository's rules (absolute paths).
config="$TMPDIR/firebase.json"
cat > "$config" <<JSON
{
  "firestore": { "rules": "$root/firestore.rules" },
  "storage": { "rules": "$root/storage.rules" },
  "emulators": {
    "auth": { "host": "127.0.0.1", "port": $AUTH },
    "firestore": { "host": "127.0.0.1", "port": $FS, "websocketPort": $WS },
    "storage": { "host": "127.0.0.1", "port": $ST },
    "hub": { "host": "127.0.0.1", "port": $HUB },
    "logging": { "host": "127.0.0.1", "port": $LOG },
    "ui": { "enabled": false }
  }
}
JSON

export MEDLINK_AUTH_PORT=$AUTH MEDLINK_FIRESTORE_PORT=$FS MEDLINK_STORAGE_PORT=$ST MEDLINK_AI_PORT=$AI
export VITE_FIREBASE_EMULATORS=true VITE_AUTH_EMULATOR_PORT=$AUTH VITE_FIRESTORE_EMULATOR_PORT=$FS VITE_STORAGE_EMULATOR_PORT=$ST
export MEDLINK_BASE_URL="http://127.0.0.1:$WEB" ROOT="$root" RESULTS="$results" PY="$py" WEB PAGES AI WORKERS="${MEDLINK_WORKERS:-}" PAGES_ONLY="${MEDLINK_PAGES_ONLY:-}" REHEARSE="${MEDLINK_REHEARSE:-}"
inner='
set -u
cd "$ROOT"
"$PY" ai-service/app.py > "$RESULTS/flask.log" 2>&1 & p1=$!
(cd frontend && exec npx vite --port "$WEB" --strictPort) > "$RESULTS/vite.log" 2>&1 & p2=$!
(cd frontend && exec npx vite --mode pages --port "$PAGES" --strictPort) > "$RESULTS/vite-pages.log" 2>&1 & p3=$!
trap "kill $p1 $p2 $p3 2>/dev/null" EXIT
for url in "http://127.0.0.1:$AI/api/assessment/health" "http://127.0.0.1:$WEB/login" "http://127.0.0.1:$PAGES/login"; do
  for i in $(seq 1 90); do curl -fs "$url" > /dev/null && break; sleep 1; done
  curl -fs "$url" > /dev/null || { echo "Timed out waiting for $url. Last server output:" >&2
    tail -n 5 "$RESULTS/flask.log" "$RESULTS/vite.log" "$RESULTS/vite-pages.log" >&2; exit 1; }
done
if [ -n "$REHEARSE" ]; then
  # Presentation rehearsal on these isolated ports: seed the synthetic demo patient, then run every demo step.
  MEDLINK_DEMO_WIPE=1 node scripts/demo/seed.mjs > "$RESULTS/seed.log" 2>&1 || { tail -n 5 "$RESULTS/seed.log" >&2; exit 1; }
  node scripts/demo/rehearse.mjs "http://127.0.0.1:$WEB" 2>&1 | tee "$RESULTS/rehearse.txt"
  exit "${PIPESTATUS[0]}"
fi
cd frontend
set -o pipefail
status=0
[ -n "$PAGES_ONLY" ] || { PLAYWRIGHT_JSON_OUTPUT_NAME="$RESULTS/main.json" npx playwright test --reporter=line,json ${WORKERS:+--workers=$WORKERS} "$@" 2>&1 | tee "$RESULTS/main.txt" || status=1; }
if [ $# -eq 0 ]; then
  # Pages-only cases, against the Pages-mode server (as in CI), plus the public Pages medical ID case.
  export MEDLINK_PAGES_QA_URL="http://127.0.0.1:$PAGES/"
  PLAYWRIGHT_JSON_OUTPUT_NAME="$RESULTS/pages.json" npx playwright test tests/pages-preview.spec.js tests/landing.spec.js \
    --reporter=line,json 2>&1 | tee "$RESULTS/pages.txt" || status=1
  PLAYWRIGHT_JSON_OUTPUT_NAME="$RESULTS/pages-id.json" npx playwright test tests/medical-id.spec.js --grep "public Pages preview" \
    --reporter=line,json 2>&1 | tee "$RESULTS/pages-id.txt" || status=1
fi
exit $status
'
echo "Results: $results"
cd "$TMPDIR"   # firebase-debug.log and firestore-debug.log stay out of the repository
# Firebase launches a shell. Preserve every Playwright argument literally,
# including grep alternatives, spaces and the no-argument Pages mode.
{
  printf 'set --'
  if [ "$#" -gt 0 ]; then printf ' %q' "$@"; fi
  printf '\n%s\n' "$inner"
} > run-tests.sh || exit 1
firebase emulators:exec --config "$config" --project demo-medlink --only auth,firestore,storage \
  "bash ./run-tests.sh" 2>&1 | tail -n 200 > "$results/emulators.log"
status=${PIPESTATUS[0]}
[ -f "$results/main.txt" ] && tail -n 25 "$results/main.txt"
[ -f "$results/pages.txt" ] && tail -n 8 "$results/pages.txt" "$results/pages-id.txt"
exit "$status"
