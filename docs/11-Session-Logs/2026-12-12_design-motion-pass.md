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

## 2026-12-13 · Demo and 360° turntable

- **Changed files (this entry):** `docs/STATUS.md`, `docs/HANDOFF.md`, `docs/09-Testing/README.md`, this log. No commit.
- **Owner constraint:** zero budget through the presentation. Staging `medlink-staging-a90e4b` stays on Spark; no Blaze, billing, payment, billable services or paid tools/assets. HTTPS staging = UI preview only (no Storage bucket, no Flask). Complete demo = local emulators plus Flask ([DEMO](../DEMO.md), `scripts/demo.sh`).
- **PR #16 now also contains:**
  - 360° Home turntable with 48 owner-approved WebP frames adapted from BodyParts3D (© DBCLS, CC BY 4.0). Attribution in `frontend/THIRD-PARTY-NOTICES.md` and the Landing footer; OBJ/MTL kept outside the repo in the owner's Codex package. The procedural mannequin was superseded and removed at the owner's request.
  - Simulated iPhone status bars and phone shell removed on mobile; safe-area insets; web app manifest and Home Screen icons.
  - `scripts/demo.sh` (`--lan`), seed `scripts/demo/seed.mjs` (requires `MEDLINK_DEMO_WIPE=1`), rehearsal `scripts/demo/rehearse.mjs` (`OFFLINE=1` blocks external requests).
- **Verification (development laptop only):**
  - Full Playwright suite: 194 passed, 1 failed, 4 skipped. The failure is `demo.spec.js:363` (image/scanned-PDF OCR); it passes 3/3 alone and downloads tesseract data from a CDN. Earlier same-day run before the asset swap: 195 passed, 0 failed, 4 skipped.
  - Rehearsal: 11/11 locally and on the LAN address, external requests blocked. Covered sign-in, Home "Ready to share", 360° turn and wrap drag, assessment via Flask (200), report save/refresh/reopen, PDF denied to second account and signed out (403), photo add and failed replacement, signed-out emergency link with no photo or motion, old link unavailable after replacement and after stop sharing.
  - Flask direct: 200 valid JSON; 422 out of range; 400 missing.
  - LAN plain HTTP (insecure context, `crypto.randomUUID` undefined, separate Chrome session on the same laptop): PDF and photo uploads work.
- **Network limits:** Wi-Fi was not switched off by the agent (it would cut its own connection). A brief real Wi-Fi drop showed the LAN address unreachable, so offline presentations must use local mode. Internet is needed only for image/scanned-PDF OCR (CDN), first-time setup (npm ci, pip, emulator jars), and GitHub/staging. Text-layer PDFs such as the demo sample work offline.
- **Not verified:** real iPhone Safari and Home Screen standalone mode (no device access; no full Xcode for the Simulator); physical second device on LAN. Owner checklist needed.
- **Review:** Sub-Brain 04 `5b339fd` APPROVED (2 Medium fixed in `87c8100`: LAN warning; frame weight to WebP 2 MB with Save-Data and narrow release). `87c8100` review pending.
- **Next:** owner phone checks; merge decision on PR #16; optional approval to vendor tesseract language data for fully offline OCR.

## 2026-12-13 · Home, anatomy and profile polish

- Home has one assessment card and one assessment link. The display bands in Home and the result gauge are Low below 60%, Medium from 60% to below 80%, and High from 80%. They describe the saved research model score, with no change to inference, persistence or clinical labels.
- Compared four classifiers in the same five folds of 242 Cleveland training records, using the same four inputs. Accuracy was 62.4% for the current Random Forest, 69.0% for Logistic Regression, 65.3% for RBF SVM and 62.8% for Histogram Gradient Boosting. The 61-record holdout was excluded from this comparison. The deployed demo model and its recorded 73.8% holdout result are unchanged.
- The anatomy effect uses the original transparent illustration as its static fallback. Live WebGL uses the supplied multi-angle sheet, eight cropped views including mirrored opposite sides, and masks, landmark-based depth and derived normals. The texture atlas uses UV-bound simulation and the existing Ferrofluid spring and bound passes. The view sequence loops with crossfades and depth-based parallax. It has no editable 3D geometry. Canvas backing resolution is capped at 480 px on the longest axis and 1.5 DPR, with drawing capped at approximately 30 FPS. Drawing stops when paused, offscreen or backgrounded. Real-device performance has not been measured.
- Shared navigation uses a decorative gooey indicator and glass icon tiles. Search has one focus edge and fixed text contrast. Quick Access has glass icon accents and no trailing arrows. Profile edit actions use pencil icons. The signed-in Allergies editor has compact rows, a severity badge, and reversible draft removal. The separated Chronic Conditions, Emergency Contacts and Medications layout variants are still pending.
- Local preview only. Build and 31 targeted tests passed covering the Home card, rear-to-front loop, reduced-motion/WebGL fallback, navigation, focus and profile-photo behavior. No commit, push, deploy or billing changes.
