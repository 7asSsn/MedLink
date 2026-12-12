# Design and motion pass · 2026-12-12

- **Branch:** `feat/design-motion-pass` in `.worktrees/design`. It is `main` plus open PRs #12–#15 and bug fixes. Not committed.
- **Owner decision:** "Not assessed yet" must be completely still. The badge is static text with no dot, which reverses PR #12's once-per-visit entrance.
- **Fixes:** CTA white label on hover and press; single search focus outline; shared sidebar on AI Assessment; stable waves; compact Home and AI Assessment design; Settings mobile tabs at 46 px; LAN HTTP upload fix via `src/ids.js` `newId` fallback when `crypto.randomUUID` is unavailable.
- **Home sharing state:** "Ready to share" only with consent, a token and a live, current published copy; otherwise "Sharing on".
- **Motion:** 20 effects in `frontend/src/ui/motion`, our own implementations inspired by React Bits, using installed dependencies only. Older React Bits-derived files are listed in `THIRD-PARTY-NOTICES.md`. Owner to confirm the Commons Clause term is acceptable.
- **Tests:** full suite 181 passed, 0 failed, 4 skipped (Chrome and emulators). One intermittent failure was seen once by the implementer at `demo.spec.js:363` (OCR); it passed 3 of 3 runs alone.
- **Review:** Sub-Brain 04 returned CHANGES REQUIRED once (Ready to share overclaim; RTL carousel), then APPROVED.
- **Recordings (local only):** `.data/demo-videos/design-motion-pass-desktop.mp4` and `.data/demo-videos/design-motion-pass-mobile.mp4`.
- **Blocked or needs owner:**
  - (a) HTTPS staging Storage needs Blaze: reports list (GET) and save (POST) return 404 because the bucket is missing; photos likewise.
  - (b) HTTPS staging assessment: Firebase Hosting serves `index.html` for `POST /api/assessment` (no Flask backend). Flask verified locally (200 valid, 422 out of range, 400 missing). Hosting options need approval; Cloud Run behind a Hosting rewrite requires Blaze.
  - (c) 360° character rotation needs a 3D model or a turntable of at least 24 frames in `public/design/anatomy-turntable/` (AnatomyTurntable hook).
- **Next:** owner review of the preview; merge decision (this branch supersedes PRs #12–#15 if merged); staging billing decision.
- **Docs note:** this log is a separate dated file; `docs/11-Session-Logs/README.md` has not been linked to it yet.
