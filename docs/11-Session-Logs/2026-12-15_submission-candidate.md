# Submission candidate · 15 December 2026

Owner request: carry out the remediation plan in `~/Documents/MedLink-Submission-Review/` (Claude-Prompt.md,
Audit.md, Test-results.tsv) and prepare MedLink for final university submission. No push, deploy or
external submission.

## Where

New worktree `.worktrees/submission`, branch `submission/candidate` at `d1ae5ec`, **uncommitted**. It starts from a
copy of the top-nav working tree (44 modified tracked files and 13 untracked paths, Codex's UI work
included) because Codex was still editing top-nav. Top-nav itself was not touched. The `.local/` mockups
were not copied.

## Changed (by area)

- **Reproducibility:** `ai-service/bootstrap.py` (new): SHA-256-verified UCI install from UCI or a local copy,
  venv, training that confirms the committed holdout and keeps the committed `evaluation.json` when only
  last-digit float drift occurs (≤ 5.6e-17 observed), artifact restore on mismatch, preflight.
  `train.py` gives an actionable missing-data error. `scripts/demo.sh` checks the data first and uses
  the bootstrap. `scripts/demo/seed.mjs` refuses to wipe emulators that hold non-demo accounts.
  `scripts/test-stack.sh` (new) runs the CI stack (fresh emulators, Flask, Vite, Pages Vite, Playwright)
  on CI ports or any offset, in a private temp directory. `scripts/package-source.sh` (new) builds the
  reviewed ZIP plus manifest and refuses credentials.
- **Configurable ports:** `frontend/tests/emulators.js` (new) is the single source for emulator URLs and
  Listen/Write interception patterns in 26 specs; the app reads `VITE_AUTH/FIRESTORE/STORAGE_EMULATOR_PORT`
  (dev only), Flask and the Vite proxy read `MEDLINK_AI_PORT`, Playwright reads `MEDLINK_BASE_URL`.
- **Product fixes:** Arabic forgot-password page showed "Show كلمة المرور الجديدة" (local reset labels moved to
  translation keys); WCAG AA contrast on NFC & Emergency and Manage Visibility (light and dark), the AI
  Assessment label and the Settings avatar initials; the select chevron (Country, Relationship) that the glass
  setup's `background` shorthand had removed; the Allergy Type dropdown restyled to match the glass setup fields
  (it kept the old pill frame); Goldman model CC BY 4.0 attribution added. Ported from
  the approved 14 Dec audit: Content Security Policy, self-hosted OCR engine, Medical Profile title, dark
  notification icon, E.164-only call links, Flask JSON errors and security headers (+9 tests).
- **Tests updated to approved behaviour, coverage kept:** local demo verification/reset vs production flows
  (production flows tested on `medlink.localhost`), phone measurement review step, split Blood Type and
  Conditions editors, Settings tabs without chevrons, Pages field-style invariants, Pages medical-ID check
  counting only real database hosts, badge stillness measured after the card's entrance settles, sidebar pill and Settings panel compared once settled, organic Home search checked by its SVG outline, read-only fields checked for readability only, sliders
  and checkboxes left to their own specs.
  New: `profile-editors.spec.js`, `audit-sweep.spec.js`, `rules-negative.spec.js`.
- Removed (unused, untracked): `ui/anatomy-spin.*`, `ui/anatomy-turn.js`, `design/anatomy-spin/`,
  `design/anatomy-surface/home-body.png` (still present in top-nav).
- Docs: `docs/SETUP.md`, `docs/DEMO-SCRIPT.md` (new), `docs/DEMO.md`, `ai-service/README.md`, `README.md`.

## Verified

See `TEST-EVIDENCE.md` in the submission package (`~/Documents/MedLink-Submission-Package/`) for the final
gate run from the extracted ZIP. Environmental findings: concurrent Firebase Storage emulators share
`$TMPDIR/firebase/storage`, and one stopping deletes it for the others (uploads return 500); the runner now
uses a private temp directory.

## Review

Sub-Brain 04 (Opus): CHANGES REQUIRED (1 High: credential check never fired under `pipefail`; 1 Medium; 4 Low),
all fixed, re-review **APPROVED** on condition of a passing full run.

## Next

Owner decisions listed in the package's READINESS-REPORT.md. Physical NFC test, real-Firebase and Safari/iOS
CSP check remain open.
