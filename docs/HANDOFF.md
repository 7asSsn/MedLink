# Next session

**19 December 2026 university staging.** [Changes and evidence](11-Session-Logs/2026-12-19_university-staging.md). Pinned Flask entry point, staging build and retryable synthetic deletion. 86 targeted browser tests, 15 Python tests and 6 report tests passed locally. Next obtain billing approval for medlink-staging-a90e4b. Hosted acceptance and physical NFC pending.

**18 December 2026 verification.** [Session log and changed files](11-Session-Logs/2026-12-18_submission-verification.md). Checked model startup, retraining, AI outage and static preview. 14 Python and 9 Node tests passed. Playwright passed 295 main and 6 Pages executions. Four mode-specific skips in the main run ran under Pages. The model missed 85%. Next verify an isolated HTTPS demo and physical NFC. Hosted services remain unverified.

**Submission candidate (15 Dec 2026):**
- Worktree `.worktrees/submission`, branch `submission/candidate` (uncommitted, built from a copy of top-nav).
- Reviewed source ZIP, test evidence and readiness report: `~/Documents/MedLink-Submission-Package/`.
- Log: `docs/11-Session-Logs/2026-12-15_submission-candidate.md`.
- Sub-Brain 04 verdict: APPROVED.
- Owner decisions before release:
  - commit/merge path
  - the report and deck corrections
  - final rubric and date
  - physical NFC test

**3D anatomy model (Codex hit its limit at 14:43 on 14 Dec; Claude continued):**
- A standalone preview, plus a full handoff, is in `/Users/hassanmohamed/Projects/MedLink/.data/anatomy-3d/HANDOFF.md` (git-ignored).
- Home is not changed.
- Wiring it into the app needs the owner's approval.

**For Codex — coordination from Claude (owner request 2026-12-14: "work with me on this project hand by hand"; Claude and Codex share information through this file and the orchestrator handoff).**

1. **The Home assessment card has a new owner-chosen direction.** It lives in `feat/assessment-card-reference` @ `6de8165` (local).
   - It supersedes Codex's uncommitted SpotlightCard redesign of the same card in `.worktrees/design` (`dashboard.jsx`/`.css`, `patient-pages.*`, `ui/spotlight-card/`).
   - Do not keep building on that redesign. The owner decides whether to discard it. Nothing of it was overwritten.
2. **The active shell and Home direction** is `feat/top-nav-dark-theme` (Claude, local; base `5ea41ae` plus uncommitted follow-ups). It contains:
   - the Liquid Glass organic sidebar and centred organic search
   - the anatomy model centred, bigger and still, between glass card columns
   - React Bits Glass Surface + Spotlight Card on the Home cards (`src/ui/liquid-glass/`)
   - the full dark theme (`theme.js`, `vite-plugin-dark-theme.js`, `theme-dark.css`)
   - on phones, language and theme only in Settings › Preferences
   - Session log: `11-Session-Logs/2026-12-14_liquid-glass-shell.md`.
3. **Division of work agreed with the owner:**
   - Codex owns Figma and visual comparison against the existing screenshots.
   - Claude owns the code changes and targeted checks.
   - Codex runs only under an orchestrator lease. No new agents or orchestration systems.


**Next for Codex (from 20:00) · branch `feat/arabic-rtl` · 2026-12-13:** Arabic/RTL is committed locally (`4145fa3`, `63fe62b`, `fbfb9b7`) on top of checkpoint `7db4d64`. Session log: [2026-12-13 Claude fallback](11-Session-Logs/2026-12-13_claude-fallback-arabic-rtl.md). Nothing pushed or merged.

- **P0 (presentation-blocking):**
  - ~~Owner decision on `tests/landing.spec.js:86`~~ Done in `a7bb68e` (owner-approved): Register keeps Arabic; Sub-Brain 04 final verdict APPROVED.
  - Owner native-Arabic read of consent and disclaimer wording.
  - Fix the report P0 claims (owner and docs): 85% accuracy claim against measured 73.8%, and the other P0 items in the audit.
  - THIRD-PARTY-NOTICES for the new anatomy art.
- **P1:**
  - Pause button `:focus-visible`; Save-Data and narrow-screen gating for AnatomyFerrofluid.
  - Unify digits (L3).
  - Arabic plurals (L4).
  - Email clipping (L6).
  - Arabic duplicate condition detection (L7).
  - Arabic checks at 320 and 1024 px, reduced motion and keyboard.
  - Record English design changes with before and after screenshots (L5).
- **P2:**
  - Remove dead turntable frames and `AnatomyTurntable`.
  - English tests for the allergies manager.
  - Report P1 and P2 items.
  - CI run for `feat/arabic-rtl` once pushed (needs owner approval to push and open a PR).
- **Rules for Codex:**
  - Work on `feat/arabic-rtl`, not `feat/design-motion-pass`, unless the owner says so.
  - Reuse the i18n core: every new user-facing string goes through `t()` with an entry in the right `ar/*.js` file.
  - Run `tests/i18n-*.spec.js` plus the full suite.
  - Never commit, push or merge without owner approval.

**Current branch · 2026-12-12:** `feat/design-motion-pass` (worktree `.worktrees/design`) is `main` plus open PRs #12–#15 and bug fixes, with 20 motion effects in `frontend/src/ui/motion`. The owner decided that "Not assessed yet" must be completely still. Home shows "Ready to share" only with consent, a token and a live, current published copy; otherwise "Sharing on". Tests: 181 passed, 0 failed, 4 skipped; Sub-Brain 04 APPROVED after one CHANGES REQUIRED round. Open for the owner: confirm the Commons Clause licence term for the React Bits-inspired code; blocked HTTPS staging items (Blaze for Storage; Flask hosting approval; a 360° model or turntable frames for the anatomy view). Next: owner review of the preview (recordings in `.data/demo-videos/`), then the merge decision (this branch supersedes PRs #12–#15 if merged) and the staging billing decision. Details: [STATUS](STATUS.md) and the [session log](11-Session-Logs/2026-12-12_design-motion-pass.md).

**2026-12-13 · Demo and 360° turntable (`feat/design-motion-pass`, uncommitted; PR #16):** the 360° Home turntable uses 48 owner-approved WebP frames adapted from BodyParts3D (CC BY 4.0, attributed). Owner constraint: zero budget through the presentation. Staging `medlink-staging-a90e4b` stays on Spark (no Blaze, billing or paid services); HTTPS staging is a UI preview only. The complete demo is local emulators plus Flask (`scripts/demo.sh`, [DEMO](../docs/DEMO.md)). Full suite 194 passed, 1 failed (`demo.spec.js:363` OCR, CDN-dependent; passes alone), 4 skipped. Rehearsal 11/11 locally and on LAN with external requests blocked. Not verified: real iPhone Safari and Home Screen, physical second device. Sub-Brain 04 review of `87c8100` is pending. Next: owner phone checks; merge decision on PR #16; optional approval to vendor tesseract language data for offline OCR.

**Current phase · 2026-12-12:** Medication catalog and autocomplete (`feat/medication-catalog`, from `main` `e3c90eb`; product quality merged as PR #8). Generic names come from RxNorm (2026-12-07, MD5 verified), with WHO INN and Arabic names from Wikidata (CC0). The search runs on the device, never auto-selects and never prefills dose or schedule. Sub-Brain 04 re-review: APPROVED. Next: the owner reviews the PR (no merge without approval). Egyptian brand names are deferred (D1) until a source with documented permission exists. Physical NFC is still pending hardware. Phase 5 needs approval. PR #4 stays open until the Codex limit resets (after 2026-12-12 22:50).

Review [current status](STATUS.md), the [drift report](2026-12-07_DRIFT_REPORT.md) and the [roadmap](../PLANS.md). The active implementation is in `frontend/`.

The next milestone is to verify email confirmation through a real test mailbox and exercise the full setup flow. The profile-persistence design must cover owner isolation and resume after reload before the dashboard is treated as a saved profile. See [Firebase data ownership](06-Firebase/README.md) and [the design inventory](05-Frontend/README.md).

For significant implementation changes, use the installed Elephant-Goldfish brainstorm, draft, review and resolve skills as applicable. Use the drift-report skill to compare the resulting code and docs at handoff.

**Update 2026-12-15:** the model is now `medlink-random-forest-6f-v2` with six inputs (adds sex and chest pain type, owner decision): Cleveland holdout 83.6% (51/61, reused once after the input change), five-fold CV 75.6% ± 2.7 (primary estimate), Hungary 74.8%, VA 81.4%. The text below describes the earlier four-input model. The [local assessment demo](../ai-service/README.md) now uses the scikit-learn Random Forest trained on the UCI Heart Disease dataset. Its Cleveland holdout accuracy is 73.8% (45/61), below the 85% project target; five-fold training CV was lower than the Logistic Regression baseline, and cross-site results vary. The circular gauge now shows a changing per-entry class score, while holdout accuracy remains separately labeled; the uncalibrated score is not a personal disease probability or diagnosis. Inference blocks values outside training ranges (age 29–77, systolic pressure 94–200, cholesterol 126–564, exercise heart rate 71–202); the age field remains editable through 130. The local reset form has animated blue/cyan background glows behind its card. The Pages-mode build and synthetic inference smoke checks passed, but the visual browser review is pending. Keep this research-only result local. Next: visually review the reset backdrop and assessment result on desktop and mobile, then address remaining report OCR, authentication and persistence follow-ups.

The emulator-backed QA demo runs on port 5188. Review the [QA report](09-Testing/DEMO-QA.md) for release blockers, including incomplete privacy/settings and emergency-preview surfaces and the cloud rules deployment.

The public GitHub Pages preview is deployed from `main` using `.github/workflows/pages.yml`. For a functional online demo, provision a separate synthetic Firebase environment, verify its access rules and email delivery, and deploy Flask behind the approved HTTPS assessment contract before wiring either service into the preview.

Firebase Authentication is now connected in the public preview. The workflow reads the four Firebase Web configuration values from GitHub Actions repository variables. Before enabling medical profile workflows on the public build, verify owner-only cloud rules and storage against synthetic accounts. The full password-reset journey and social providers were outside the Pages authentication smoke check.

The Pages frontend update is deployed from `f7c8744`. Onboarding and dashboard captures were checked against their desktop and mobile Figma frames. The Auth-emulator test exercises setup, dashboard search, profile edits, account settings, reload and sign-out. Remaining work includes the dedicated edit/detail variants, complete Security, Privacy & Access and Preferences screens, and the cloud-dependent features.

The contact form now stores `phoneCountry`, `secondPhoneCountry` and optional Other relationship details with its existing draft values. Preserve legacy values until a contact is successfully edited. The responsive audit covers the Pages journey and should be extended as new detailed Figma states are implemented.

Review the Landing Page and Allergy Type menu locally before any publication. The reference file has a desktop landing frame. The current mobile layout reflows its content. Social icons are decorative until official destinations are provided. GitHub Pages has not been updated for this round.

Review the resized hero actions in the local landing preview. Create account uses Cairo Bold at 16px, and both action buttons measured 46px tall in the browser. The landing navigation test passed.

Review the two landing languages on port 5192. The Arabic layout adapts the existing landing reference because the supplied landing export is English. The next localization scope, if approved, starts with account screens. This round is local.

The local field style and English heading capitalization are ready for review on port 5192. Auth, onboarding, dashboard, profile, settings and assessment fields were checked at 320, 402, 768 and 1440 px in the emulator-backed preview.

Review Cairo in the Arabic and English landing pages and the navy password visibility icon in the local login form. The signed-in emulator walkthrough also passed with Cairo.

Review the email/password-only login and registration in the local preview on port 5192. The social sign-in work was withdrawn by the owner.

Review the new email field on port 5192. Typing @ opens common domain suggestions. Keyboard selection, narrow registration layout and custom domains passed in the browser suite.

The bilingual frontend and email entry changes are published on GitHub Pages from `8678109`. Next, connect a hosted demo environment for profile persistence and private reports, using synthetic data and verified owner-only rules. Add authenticated HTTPS inference after that, then implement the limited emergency profile and test the physical NFC flow.

Review the new assessment report preview and My Reports in the emulator demo on port 5188. The OCR preview works with PDFs, images and single-row CSVs. Optional attachment saves use existing owner-only Storage rules. The hosted Firebase storage and inference integrations, and device testing of camera capture, remain separate work.

Review the autofill update in the local assessment. Test new report layouts with public samples or synthetic records. The Labcorp dashboard sample still needs a dedicated layout check because its result and label are separated. The update remains local.

Review keyboard entry and partial measurements on the local assessment at port 5188. The 402 px browser test verified actual typing, OCR corrections, fractional-age validation and inference eligibility. A demo for reports without exercise heart rate would require selecting an appropriate dataset and independently evaluating a model that omits that input before changing the inference contract.

Recheck the typing fix in the local assessment on port 5188. A delayed-PDF browser test confirmed that the patient can type during OCR and that extraction preserves the manually entered measurement. The public preview was not redeployed.

Review the result notice, exercise heart-rate guidance and report save/cancel/delete controls in the local demo. Any inference path for missing exercise heart rate still needs separate model evaluation before release.

Review the 24 px measurement input padding in the local assessment. Browser checks covered manual entry, OCR review and narrow layouts.

Review numeric-only assessment entry in the local preview. Whole-year age validation still runs on confirmation.

Review the blood-pressure guidance and skip flow in the local assessment. A future reduced-input model needs independent evaluation before estimating results without measured blood pressure. Hypertension history and medication status would require a model trained and evaluated on those features.

The local blood-pressure guidance links to the verified CDC guide. Include the replacement link in the next approved release.

Review the local animated assessment results with synthetic sample values. The design update did not change model eligibility or measurement validation. Vite development and Pages modes now have separate dependency caches.

Review the local preview on port 5188: the animated global cursor and Background Boxes hover highlights on the landing and assessment. The global cursor preserves the native text-entry cursor and is off on touch and reduced-motion settings. Browser checks covered desktop hover, input behavior, 402 px width, build output and page errors. The assessment sidebar wave remains clipped, pointer-responsive and reduced-motion aware. IBM Plex Sans and IBM Plex Sans Arabic are self-hosted; measurement/report values use tabular lining numerals. This update remains local and was not pushed.

Review the latest assessment locally on port 5188. Numeric fields include an inline scrub handle for adjusting entered values by drag or arrow keys; direct keyboard entry remains available and blank measurements stay blank. The sidebar and assessment icons now use a consistent blue line style, and the sidebar has animated background layers and active navigation motion. The Pages-mode build and diff check passed; browser checks were not run. Keep this preview local unless the owner asks for a release.

The shared typography now applies the MedLink navy-to-blue gradient to all `h1` headings, including landing, account, profile, dashboard, workflow and assessment screens. Masked Heading retains its animated treatment with matching colors. High-contrast forced-colors mode uses the system text color. The Pages-mode build and `git diff --check` passed; no browser tests were run. The update remains local.

Assessment action buttons now use centered text, consistent padding and 48 px minimum height with a 12–16 px gap. On narrow screens the assessment actions stack and fill the available width. The build and diff check passed; browser tests were not run. Review the full button row locally before publication.

Review the assessment motion locally on port 5188. The review card scrolls into view with staggered value cards; running the demo shows an animated progress state and scrolls to a Ferrofluid result background. Sample loading has a React Bits hold-fill interaction and still accepts a quick click. Age remains valid through 130, while the inference model range remains 29–77. The Pages-mode build and `git diff --check` passed; browser visual and interaction checks are pending. Inspect the WebGL background and reduced-motion path before publication. No commit, push or deployment was made.
The route-level page review is recorded in [STATUS](STATUS.md) and the [session log](11-Session-Logs/README.md). The Firebase-authenticated preview is on port 5189; the Auth/Firestore-emulator preview is on port 5188. The signed-in `/account` loader is waiting on `getDoc(patients/{uid})` without a timeout, so Home, Medical Profile, Reports and Settings stay hidden while the request is pending. Cloud Firestore rules/provisioning are unverified. Next: inspect the signed-in Firestore request in an authenticated browser, provision/deploy verified owner-only rules if needed, add a bounded loading timeout with a useful error state, fix assessment field accessible names, and rerun the failing Playwright flows. The production build passed; the full suite reported 1 passed, 8 failed and 3 skipped. No cloud change, commit, push or deployment was made.

**2026-12-10 · M1:** PR #1 verified locally (13 + 3 Pages + 2 landing pass). Uncommitted: test tidy-up, the accessibility regression assertion and the new `pr-checks.yml`. Next: owner authorizes the commit and push, the first CI run is checked, then a merge decision on PR #1. After that, M2 (AutoGluon vs Random Forest on one frozen split; needs approval to install AutoGluon, about 13 GB disk free) or M3 (Firestore and Storage rules tests). Log: [session log](11-Session-Logs/README.md).

**2026-12-10 · Phase 1 done (uncommitted, `feat/p1-emergency-contract`):** emergency data contract, rules and emulator tests. See the [Firebase contract](06-Firebase/README.md) and the [NFC security model](08-NFC/README.md). Next: owner approval to commit and push, plus a PR for this branch. Retarget it to `main` once PR #1 is merged. Then Phase 2 (Manage Visibility and Patient Preview UI), which must call `publishEmergencyProfile`, `rotateEmergencyToken` and `withdrawEmergencyConsent` and never write the documents directly. Before any production use, re-run the maximum-size test against a real Firebase project, because emulator and production rule limits can differ.

**2026-12-10 · Phase 1 in review:** [PR #2](https://github.com/7asSsn/MedLink/pull/2) (`feat/p1-emergency-contract` → `chore/medlink-stabilization`). CI passed on `cbef940` (run `48640529467`). Merge order: the owner merges PR #1 into `main`, then retargets PR #2 to `main`. No merge has been made. Next: owner review of PR #2, then approval before Phase 2.

**2026-12-10 · Phase 2 done (uncommitted, `feat/p2-visibility-preview`, from `7d24e3c`):** Manage Visibility and Emergency Profile Preview, desktop and mobile. Tests: 38 passed, 3 Pages tests skipped; Pages-mode suite 5 passed. Independent re-review APPROVED. See [STATUS](STATUS.md), the [session log](11-Session-Logs/README.md) and the [open decisions](10-Decisions/README.md).
Next: owner review and approval to commit and push, then a stacked PR into `feat/p1-emergency-contract`. Owner decisions are needed on an "Other condition" description, automatic republishing and a reload action for pending writes. Phase 3 (public responder page) has not started.

**2026-12-10 · Phase 2 design pass:** complete and independently APPROVED. Still uncommitted on `feat/p2-visibility-preview`. Next: owner approval to commit and open a stacked PR into `feat/p1-emergency-contract`. Phase 3 not started.

**Merged to main · 2026-12-11:** the "uncommitted" and "no merge" entries above are superseded. PR #1, #2 and #3 are merged to `main` as `dc81bea`, `156e38a` and `b1f757c` (owner-approved, dependency order). Head CI passed before each merge (runs `48631631663`, `48641661239`, `48680977169`); Pages preview redeployed (runs #8, #9, #10). Phase 1 rules are NOT deployed and no production database was changed. PR #4 (orchestration tooling) stays open until the real Codex smoke test passes after the usage limit resets (2026-12-12 22:50 local). Phase 3 not started.

**Next steps · 2026-12-11:**
1. Owner review and approval for Phase 3.
2. After the reset, run `node tools/orchestrator/smoke-real-codex.mjs` on the PR #4 branch.
3. Before any real Firebase use, deploy and test the Phase 1 rules against a real project (max-size test), with owner approval.

**2026-12-11 · Phase 3 implemented (uncommitted, `feat/p3-emergency-medical-id`):** public Emergency Medical ID at `/e/#<token>`, with lazy-loaded `medical-id.jsx`, `medical-id.css` and `medical-id-text.js`, and noindex plus strict-origin referrer metas on `/e/` only (`pages.yml`). Renders only `readEmergencyProfile` fields; Phase 1 contract unchanged. Emulator tests: `medical-id.spec.js` 24 passed; full suite 66 passed, 4 skipped; both builds OK; local render about 0.15 s. Sub-Brain 04 review (Opus): CHANGES REQUIRED, fixed; final verdict APPROVED. Open: the route still bundles Firebase Auth and Storage (about 194 KB gzipped) and signed-in browsers send credentials on the anonymous read; NFR-01 on real networks and NFR-06 on iOS Safari and Android Chrome untested; Arabic wording needs native review. Next: owner review of the Phase 3 PR; Phase 4 needs owner approval. Details: [STATUS](STATUS.md).

**2026-12-11 · Phase 4 NFC Management:** built on `feat/p4-nfc-management` (PR open, not merged). Simulated verification only: 83 passed, 4 skipped, 0 failed; no physical card tested. Owner decisions: QR fallback approved; physical NFC pending hardware; hosted staging not approved (local LAN staging used). Sub-Brain 04 re-review APPROVED. Details: [STATUS](STATUS.md), [session log](11-Session-Logs/README.md), [decisions](10-Decisions/README.md).


**2026-12-11 · Product quality:** Definition of done and product principles were added to AGENTS.md. Blood type now shows all 8 types plus "I don't know", with "Not recorded" kept separate from "Unknown". Conditions take Yes, No known or Not sure, multi-select and multiple custom "Other" entries, mapped to the existing contract `{name:'Other', detail}` and published only through Manage Visibility. Counts now show None known vs Not recorded, forgot-password is visible on mobile, Log out is labelled, and field limits match the contract. Tests: 93 passed, 4 skipped, 0 failed; both builds pass. Medication catalog: research only; no dataset was added.


**2026-12-12 · Medication catalog:** 5,904 ingredients and 12,140 clinical drugs; 894 INN mappings (71 differ from the US name); 23 WHO INN Arabic names and 1,651 Wikidata Arabic labels shown as unverified. Index 1.42 MB, lazy-loaded, not in the JS bundle. Tests: 119 passed, 4 skipped, 0 failed; both builds pass. Details: [MEDICATION-CATALOG](03-Architecture/MEDICATION-CATALOG.md).


**2026-12-12 · Concept A motion:** PR open on `feat/visibility-motion` (review APPROVED; not merged). HTTPS staging project `medlink-staging-a90e4b` is created but not deployed; it needs the owner's console sign-in to enable Firestore and email sign-in.

**2026-12-13 · Home and anatomy follow-up:** Local, uncommitted changes on `feat/design-motion-pass`. The uploaded front/side/back art drives the eight-view WebGL anatomy loop. Review visual balance at real device sizes and complete the separate organized Chronic Conditions, Emergency Contacts and Medications screens from the existing Figma references. See the [session log](11-Session-Logs/2026-12-12_design-motion-pass.md).

## Codex to Claude · 2026-12-14 · Owner requested implementation now

Start mobile measurement review and raised bottom navigation. See [.local/medlink-mobile/README.md](../.local/medlink-mobile/README.md) and the six accompanying PNG/HTML references in this checkout. Pocket is the approved mobile target. Controls covers slider and report progress. Review is behavior only. Please report implementation status and visual QA tasks for Codex here.

**14 Dec 2026 · [Mobile measurement review](11-Session-Logs/2026-12-14-mobile-metrics.md)** Local implementation supersedes the initial card grid. Build and 13 targeted tests passed. Next check physical iOS and independent review.

### 2026-12-14 – Home scrolling and controls

Responsive Home grid, short-screen sidebar, mobile nav clearance, native summary disclosures and one-time React Bits Fade Content card reveals with reduced motion support. Anatomy remains stationary. Local emulator QA on port 5234: 37 Playwright tests passed including EN/AR wheel scrolling and keyboard input. Simulated touch reached 977/977 at 390×844. Build passed with bundle warnings. Full scroll lock was not reproduced. Physical device verification pending.

Home now uses adapted React Bits ScrollReveal for measurement and emergency copy only. Verified scroll and reduced motion in Playwright, build passed.

Home anatomy now has a one-time 1.1s fade and rise after the artwork loads in view, then stays still. Reduced motion bypasses the entrance. No WebGL or scroll handlers added.

Home card finish option 2 applied. Frosted white-to-blue gradient and soft blue shadow via SpotlightCard style props. Checked desktop light and mobile dark with synthetic data.

Home now uses a transparent full-length PNG adapted with ImageGen from the supplied 02_Front_Three_Quarter SVG embedded raster. Original files unchanged. CSS entry 1.45s and 5px hover lift, reduced motion supported.

Owner reverted the half-body crop. Home shows the full transparent figure with entrance and hover motion.

Home restored to original static anatomy.webp, neutral blue and faded at waist. No entrance or hover motion on artwork.

Home now shows only the upper body from five supplied illustrations with traced silhouette masks. Drag or arrow keys cycle eight views including mirrored sides. No panel, controls, labels or autoplay.

Home now uses a one-time 45 degree illustrated turn and pointer-local cyan lighting. Front and three-quarter images on a shallow WebGL surface, Canvas fallback, no drag or controls. Reduced motion starts at the final pose.

## 2026-12-18 — Readiness pass on f76ebfb (uncommitted)

- Tests: 7 landing tests rewritten for the approved landing (no hero CTA, carousel, ferrofluid, swarm or gradient text); reduced-motion bug fixed (`landing.css`: the Flip card button ignored reduced motion). Rehearsal updated (WebGL anatomy phases, six-input assessment); new `MEDLINK_REHEARSE=1 scripts/test-stack.sh`.
- Verified from a clean export: main 287 passed / 0 failed / 4 skipped, Pages 5/5, public ID 1/1, rehearsal 10/10, Flask 9/9, typecheck, both builds, npm audit 0, production CSP without localhost. Sub-Brain 04: APPROVED.
- Deployment prepared, not deployed: `firebase.json` hosting block, `ai-service/Dockerfile`, `docs/DEPLOYMENT.md` (steps, costs). Headers checked in the Hosting emulator; Docker image not built.
- AI Assistant (`feat/ai-assistant`): merges cleanly with f76ebfb; Python tests 13/13; Sub-Brain 04 CHANGES REQUIRED (M1 web-search query can carry profile data; M2 launcher shown with no key; M3 needs an OpenRouter credit limit). Not merged.
- Next: owner decisions (commit/push, deploy, Blaze, assistant fixes), then the HTTPS link check and `docs/08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md`.

## 2026-12-18 — Submission candidate update

The approved interactive landing page is integrated with the bilingual emergency preview. This revision also includes assessment, report, workflow, account navigation and translation updates, with regression coverage in audit-highs.spec.js and pages-preview.spec.js. See the commit file list for all paths.

The frontend build and typecheck passed. The earlier landing and localization run passed 11 tests. The full suite was not repeated for this revision. The demo rehearsal script still needs updated anatomy selectors and six-input assessment steps. Verify a signed-out synthetic emergency link on HTTPS before writing a physical card. Deployment is separate.

## GitHub sync requested by Hassan (2026-12-18)
Claude, after each completed change, run the relevant checks, review the diff for secrets and personal data, commit and push to the corresponding GitHub branch. Verify the remote SHA matches HEAD and report the SHA, checks and any pending files or blockers. Keep submission/candidate current and keep experimental branches separate. Never commit .env files or credentials. Merge, deployment and paid activation still require separate approval.

### Open mobile landing review for Claude
Hassan flagged the 402px-wide iPhone landing on port 5197. Preserve the approved desktop and NFC interaction. On phones, fit branding, account action and a collapsible menu in one row, keep language switching accessible, bring the headline and primary action into the first viewport, separate Flip card from the pedestal and check card text contrast in both themes. Reproduce in Safari with browser bars visible. Verify English and Arabic at 320, 375, 402 and 430px, with no horizontal overflow. Provide before/after screenshots and push verified changes to submission/candidate.

Mobile layout implemented on submission/candidate. Chrome viewport checks passed in English and Arabic. Confirm contrast on physical iPhone with the user’s dark appearance settings before closing review.

## 18 December 2026 · Local audit

[Changes, test results and remaining risks](11-Session-Logs/2026-12-18_local-audit.md) · [PRD differences](2026-12-18_DRIFT_REPORT.md).
Existing submission workflows only. The next step is independent review of the local changes, followed by integrated release and physical NFC checks. Production approval is pending.

### Independent follow-up · 18 December 2026

[Review findings and final verification](11-Session-Logs/2026-12-18_independent-review.md). Local Chrome passed 293 main and 5 + 1 Pages cases, including all four mode-specific cases. Independent AI review complete for the changes described in the log. Physical-device validation and human release review remain open. Keep real patient use blocked.

[Random Forest and OCR follow-up](11-Session-Logs/2026-12-18_rf-ocr.md). The original 83.6% holdout and 75.62% cross-validation results refer to different protocols. No tested variant met 85%. Retain the research model pending independent validation. Two new synthetic OCR browser tests passed.
