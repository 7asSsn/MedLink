# 2026-12-14 — Home AI Assessment card after the owner's reference score card

Branch `feat/assessment-card-reference` (worktree `.worktrees/assessment-card`, from `feat/arabic-rtl` 7bf6e60). Local commit only; not pushed.

## Request
Recreate the owner's reference score card ("Methylation Risk Score" mock-up) as the Home AI Assessment card: glassy blue-grey shell, translucent inner panels, large value with smaller caption, gradient scale with an I-beam marker and min/max labels, right-aligned result label, explanation, bottom chips + legend, smooth marker motion, hover, responsive, Arabic RTL. Constraints: no unsupported risk scores, risk categories or disease predictions; a gradient only for a supported metric with a defined range, otherwise neutral blue; keep the experimental disclaimer; no change to the model, medical logic or the rest of the dashboard.

## Decisions
- **Metric:** the only value shown is the saved Random Forest `model_score` (predict_proba of the predicted class), 0–100 %, with the owner-approved display bands from `assessment-confidence.js` (Low < 60, Medium 60–79.9, High ≥ 80; approved 2026-12-13). No new medical value is derived.
- **Neutral blue scale:** these are model-confidence bands, not clinical risk, so the green→red palette of the reference was not used.
- **Typography:** MedLink IBM Plex Sans/Arabic kept (brief mentioned Inter, but also said to preserve MedLink typography). Regular/medium weights used.
- **Reference wording mapped to supported content:** "Risk Score" → "About this score" with the existing not-a-diagnosis explanation; "Areas of Concern" → "Result details" with chips for the pattern, "Research result" and "Random Forest"; legend → Low/Medium/High with a visible "Model confidence" caption.
- **Status label** stays plain text with no dot (earlier owner decision, `assessment-badge.spec.js`).
- **Anatomy figure** kept (owner-approved art, `turntable-mobile-app.spec.js`); its container now keeps the art's 256:264 ratio so it no longer stretches in the taller card. The old skewed emblem was removed (not in the reference).

## Files
- New: `frontend/src/assessment-summary.jsx`, `frontend/src/assessment-summary.css`, `frontend/tests/assessment-summary.spec.js`, this log.
- Changed: `frontend/tests/demo.spec.js` (Home chips assertion), `frontend/src/dashboard.jsx` (renders `<AssessmentSummary>`, emblem removed), `frontend/src/dashboard.css` (obsolete card rules removed), `frontend/src/i18n/ar/home-pages.js` (Result details, Model confidence, About this score, Low, Medium, High).

## Verification
- Browser (Vite 5233 + emulators, synthetic accounts): screenshots at 320/390/768/1024/1440 in en and ar, saved and empty states (`.data/assessment-card/`, gitignored). No horizontal overflow; marker at 87.4 % (mirrored in RTL); figure clear of panels and actions.
- `assessment-summary.spec.js`: 13/13 passed (score, Low 0.55 / Medium 0.6 / High 0.8 bands, no-score and empty states, Arabic mirroring, reduced motion, fit at 320/390/768). Mutation check: removing the reduced-motion rule fails the reduced-motion test.
- Full suite (playwright.config.js against 5233 + emulators): **239 passed, 0 failed, 4 skipped** (the same 4 Pages-only skips as PR #17). A first run overlapped other test runs and had 3 failures: `nfc.spec.js:462` and `visibility.spec.js:253` passed on rerun (timing); `demo.spec.js:64` was a real contract change, see below.
- `demo.spec.js:163` updated: it asserted the old one-line "pattern · Research result" text; the card now shows the pattern and "Research result" as separate chips, and the assertion checks both chips.
- Sub-Brain 04 (medlink-review-qa, Sonnet): first CHANGES REQUIRED (Medium: pattern chip carried the band colour and could read as a disease level; Low: #5d7690 contrast, missing Low/0.8 tests, duplicate heading). All fixed; re-review **APPROVED**.

## Open items
- Codex has an uncommitted redesign of the same card in `.worktrees/design` (SpotlightCard). This branch conflicts with it in `dashboard.jsx`/`dashboard.css`; the owner chooses which to keep.
- Informational: a predicted-class probability is ≥ 50 %, so the lower half of the 0–100 % scale is effectively unused.
- Push/PR need owner approval.
