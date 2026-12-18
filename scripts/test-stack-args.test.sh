#!/usr/bin/env bash
# Check the emulator launch boundary with a fake CLI. No server is started.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
sandbox="$(mktemp -d)"
trap 'rm -rf -- "$sandbox"' EXIT
export TMPDIR="$sandbox" PATH="$sandbox:$PATH" MEDLINK_RESULTS="$sandbox/results"
export MEDLINK_PYTHON=/usr/bin/true MEDLINK_PORT_OFFSET=36000
cat > "$sandbox/firebase" <<'STUB'
#!/usr/bin/env bash
set -eu
[[ "${!#}" == "bash ./run-tests.sh" ]]
# Evaluate only the generated positional arguments, never the server commands.
head -1 run-tests.sh > args.sh
source ./args.sh
[[ "$#" == "$EXPECTED" ]]
if [[ "$#" != 0 ]]; then
  [[ "$1" == '-g' && "$2" == 'report|OCR|file review' ]]
fi
STUB
chmod +x "$sandbox/firebase"
EXPECTED=0 bash "$root/scripts/test-stack.sh"
EXPECTED=2 bash "$root/scripts/test-stack.sh" -g 'report|OCR|file review'
