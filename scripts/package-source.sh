#!/usr/bin/env bash
# Builds the MedLink source ZIP for submission, plus a manifest (path, size, SHA-256), outside the
# repository. Contents: every tracked file in its working-tree version, plus untracked files Git
# does not ignore, minus anything on the exclusion list below. Never included: environment files
# (only .env.example), dependencies, virtual environments, the UCI data, trained model artifacts,
# test output, local mockups (.local/), agent settings (.claude/) and local demo state (.data/).
#
#   scripts/package-source.sh [output-dir]      default: ../MedLink-submission next to the repository
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:-$(dirname "$root")/MedLink-submission}"
case "$out" in "$root"|"$root"/*) echo "Write the package outside the repository." >&2; exit 1;; esac
mkdir -p "$out"
stamp="$(date +%Y%m%d)"
name="MedLink-source-$stamp"
list="$(mktemp)"; trap 'rm -f "$list" "$list.all"' EXIT

cd "$root"
{ git ls-files --cached; git ls-files --others --exclude-standard; } | sort -u > "$list.all"
exclude='^(\.local/|\.claude/|\.data/|\.worktrees/|figma/.*\.fig$)|(^|/)(node_modules|\.venv|venv|__pycache__|test-results|playwright-report|dist|coverage)/|(^|/)\.env($|\.)|(^|/)\.DS_Store$|\.(log|pyc|pem|key|p12|orig|rej)$|service-?account.*\.json$|\.local\.md$|^ai-service/(data|artifacts)/'
while IFS= read -r f; do
  [ -f "$f" ] || continue                       # deleted in the working tree
  if [ "$f" != frontend/.env.example ] && printf '%s\n' "$f" | grep -Eq "$exclude"; then continue; fi
  printf '%s\n' "$f"
done < "$list.all" > "$list"

# Refuse to package anything that looks like a credential (this script itself holds the patterns, so it is skipped).
hits="$(grep -v '^scripts/package-source.sh$' "$list" | tr '\n' '\0' | xargs -0 grep -IlE \
  'AIza[0-9A-Za-z_-]{35}|-----BEGIN [A-Z ]*PRIVATE KEY-----|"private_key"|ghp_[0-9A-Za-z]{36}|sk-[A-Za-z0-9]{32,}' 2>/dev/null || true)"
if [ -n "$hits" ]; then
  printf '%s\n' "$hits" >&2; echo "Possible credential in the files above. Nothing was packaged." >&2; exit 1
fi

rm -f "$out/$name.zip"
zip -q -X "$out/$name.zip" -@ < "$list"
{
  echo "# $name"
  echo "# source: $(git rev-parse --short HEAD) plus working-tree changes; built $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "# size_bytes  sha256  path"
  while IFS= read -r f; do
    printf '%s  %s  %s\n' "$(wc -c < "$f" | tr -d ' ')" "$(shasum -a 256 "$f" | cut -d' ' -f1)" "$f"
  done < "$list"
} > "$out/$name.manifest.txt"
shasum -a 256 "$out/$name.zip" > "$out/$name.zip.sha256"
echo "$(wc -l < "$list" | tr -d ' ') files -> $out/$name.zip"
echo "Manifest: $out/$name.manifest.txt"
