# Initialization · 7 December 2026

Inspected the three original workspace files and found no local Git worktree or package manifest. A separate React project exists under ~/Desktop/untitled folder/medlink and was not modified. The historical Arabic review points to another Figma file. Read Chapter 3 of the named report in the adjacent Desktop report folder and inspected the two canonical Figma pages, direct screen inventory, component sets and variable modes/aliases. Created five root guides and the documentation vault. Runtime, physical NFC, security, model and visual tests remain planned.

Initialized local Git metadata for the planning workspace. Files remain uncommitted. Verified 19 planning Markdown files and all relative links. In the final desktop Home frame (9006:11275), inspected vertical Auto Layout, Inter text and 12 prototype destination bindings including Health, profile, settings, NFC, emergency preview and four profile shortcuts. These are configured links, not runtime tests.

## React frontend started · 7 December 2026

The active frontend is in frontend/ in this workspace. Login and registration use their final desktop and mobile frames. Password reset adapts the approved desktop frame. Firebase SDK actions require development project configuration. The React production build passed. Browser checks covered login at 320, 402, 768 and 1440 px, form feedback without Firebase configuration, and navigation to registration and reset. Live authentication and the post-login journey remain unverified. Next: configure and test the development Firebase project, then implement the approved verification/onboarding destination.

## AutoGluon assessment demo

Downloaded four processed UCI cohorts and attribution metadata. Trained four AutoGluon candidate families and evaluated the selected ensemble on Cleveland holdout and external sites. Added the local Flask endpoint, React assessment route and browser report extraction. The production frontend build and live model health route passed. Results are in [evaluation.json](../../ai-service/evaluation.json). Public release and clinical validation remain open.

Browser checks passed for synthetic CSV import, PDF text extraction, PNG OCR, reviewed values reaching live inference, and the 402 px layout without horizontal overflow. The API rejected an age outside the demo cohort. Both local services were running at handoff.

## Demo QA and fixes · 7 December 2026

Changed Firebase emulator configuration and rules, patient data access, setup and account workflow, report library, assessment, and Playwright tests. Fixed lost setup progress, missing search and profile editing, report storage/removal, assessment persistence, and credential error handling. Reviewed the first QA report with an independent EGM reviewer and rechecked affected flows. [QA evidence and open items](../09-Testing/DEMO-QA.md)

## GitHub Pages preview · 7 December 2026

Made the MedLink repository public with owner approval. Added `.github/workflows/pages.yml` and `frontend/src/paths.js`. Updated the authentication, account, assessment and report components to use the Vite base path. The deployment builds directory entry points for the existing routes. Kept development credentials, design exports, internal documents and model artifacts out of the public commit.

The Pages-mode build and local assessment Playwright regression passed. On the deployed site, the six entry URLs returned HTTP 200 and the login, registration and reset links rendered their intended screens. The full emulator suite was outside this static deployment check. Cloud authentication, inference and NFC remain pending. See [handoff](../HANDOFF.md).

## Firebase Authentication on GitHub Pages · 7 December 2026

Added Firebase Web configuration to GitHub Actions variables and wired the Pages build to those variables. Updated the authentication, account, report data and assessment code to keep the Pages deployment scoped to email/password Authentication. The verified state reuses the verification layout and provides sign-out.

The Pages-mode build and local assessment Playwright regression passed. GitHub Actions deployed commit `5e897d5` successfully. The deployed login page handled an invalid-credential response from Firebase. With a synthetic Gmail alias, Firebase accepted signup, sent the verification message, accepted the link and returned a verified login. No cloud medical storage, AI endpoint or social providers were enabled.

## Post-verification frontend · 7 December 2026

Reused the verification gate and setup state machine. Updated `workflow.jsx`, `workflow.css`, `patient-data.js` and the Pages mode flag consumers. Added the Figma-sourced dashboard, profile overview and My Account components, their CSS and local assets, plus current-tab draft storage in `preview-profile.js`. No cloud medical data services were enabled.

The Pages production build passed. Playwright passed the Pages-mode journey with the Auth emulator, including onboarding after verified login, draft reload, dashboard search, profile changes, account changes and sign-out. The assessment and password-reset regression tests passed separately. Compared desktop and mobile captures of the primary pages to Figma. Dedicated profile edit/detail and settings variants, private uploads, cloud persistence, Flask on Pages and NFC remain pending. Published as commit `f7c8744` with owner approval. GitHub Actions run 47912428756 succeeded, and a signed-in live browser opened Personal Information.

## Emergency contacts and UI review · 7 December 2026

Updated the shared primary and secondary contact controls in `frontend/src/contact-phone.jsx`, `workflow.jsx` and `workflow.css`. The country choice controls the visible calling code and phone validation. Saves use E.164 and keep the selected country. Choosing Other requires a nonblank relationship description. Switching away removes that description. Native dropdowns share inset spacing and an existing Figma chevron.

The Pages production build passed. The Pages-mode browser audit checked 18 screen states at 320, 402, 768 and 1440 pixels for horizontal overflow and clipped form controls. The contact flow rejected an invalid number, saved US and GB numbers and custom relationships, and restored the values after reload. The local assessment and password-reset regressions also passed. Screens outside the implemented Pages journey and real-device verification remain pending.

GitHub Actions run 47914732053 deployed commit `9141ccb`. Verified the country prefix and required Other field in a signed-in browser tab using a disposable demonstration draft.

## Local landing page and Allergy Type menu · 7 December 2026

Implemented the Figma NFC-first landing frame in `landing.jsx` and `landing.css` using the original exported assets. The new `entry.js` selects the public landing at the root and leaves the existing account and assessment routes on their existing entry point. The supplied dropdown SVG informed `selection-menu.jsx` and the workflow styles. Existing Medication values still render under the Drug label.

The Pages-mode build passed. The landing browser test checked five viewport widths, section anchors, original assets, sample profile dialog, registration and sign-in links. The verified setup browser test checked allergy menu selection, Escape dismissal and required validation. The desktop landing was reviewed against the supplied Figma frame. There is no matching mobile landing frame in the inspected Mobile page, so mobile uses the responsive reflow. The owner chose local preview, so no commit or push was performed.

## 2026-12-07 · Landing hero button

Updated `frontend/src/landing.css` to shrink the hero Create account button to 16px Manrope Bold and match the neighboring action's 46px height. Confirmed the dimensions in the local browser. The Playwright landing navigation test passed. The next step is owner review of the local preview.

## 2026-12-07 · Landing typography and Arabic

Localized the public landing page in `frontend/src/landing.jsx`, `frontend/src/landing-ar.js` and `frontend/src/landing.css`. Updated the frontend package manifest and lockfile for Noto Sans and Noto Sans Arabic. Added RTL coverage to `frontend/tests/landing.spec.js`. Both landing tests passed, including horizontal overflow checks at 320, 402, 768, 1024 and 1440 px, language links, the Arabic sample dialog and registration navigation. The Pages-base build and `git diff --check` passed. Reviewed desktop and mobile Arabic hero captures during implementation. The Arabic landing uses the existing English layout as its design source. Next step is owner review of the local preview.

## 2026-12-07 · Shared field styling and English headings

Updated `styles.css`, `workflow.css`, `dashboard.css`, `patient-pages.css` and `assessment.css` to share the requested border, text and radius across fields, including search wrappers and country, relationship and allergy pickers. Updated `styles.css` and `landing.css` to capitalize English headings. Extended `pages-preview.spec.js` with visual property assertions and a keyboard focus check. Three Playwright tests and the Pages-base build passed. Next step is owner review of the local preview.

## 2026-12-07 · Cairo and password visibility icon

Added `typography.css` and imported Cairo in `entry.js`. Updated the shared styles, workflow styles, landing styles and font dependencies to use Cairo on both scripts. Constrained the landing navigation decoration to prevent overflow at 320px. Updated the auth button in `main.jsx` and `styles.css` to color the existing eye silhouette with the shared field text token. Both landing tests and the Pages walkthrough passed, including actual font loading, responsive layout and both password visibility states. The Pages-base production build and diff checks passed. Next step is owner review of the local preview.

## 2026-12-07 · Desktop social sign-in controls

Updated `frontend/src/main.jsx` and `frontend/src/styles.css` to show the same provider row on desktop login and registration. Extended `frontend/tests/pages-preview.spec.js` to check visibility at 320, 402, 721 and 1440 px, registration and the password-reset screen. Inspected the desktop login screenshot. Three Playwright tests, the Pages-base build and diff checks passed. Live OAuth sign-in was outside this check. Next step is owner review of the local preview.

## 2026-12-07 · Typography colors and preview sign-in diagnosis

Added shared color tokens in `frontend/src/typography.css` and updated `styles.css`, `landing.css`, `workflow.css`, `dashboard.css`, `patient-pages.css` and `assessment.css` to apply them to text on light surfaces. Updated the landing and Pages Playwright checks to verify exact colors, white text on the dark login panel and the existing Pages-mode Google response. Three Playwright tests, production build and diff checks passed. Live social provider setup remains unverified. Next step is owner review of the local typography.

## 2026-12-07 · Social sign-in wiring

Removed the Pages-only OAuth guard in `frontend/src/auth.js`, added provider error messages in `frontend/src/main.jsx`, updated the frontend README and added three synthetic provider popup tests in `frontend/tests/pages-preview.spec.js`. Six Playwright tests and the Pages-mode production build passed. Checked live Firebase providers and authorized domains and checked the Google Cloud branding support-email picker. The requested support address was unavailable. Live provider settings were not saved. Next steps are approving an eligible Google support address and providing access to the project-specific Meta and Apple developer configurations.

## 2026-12-08 · Email/password-only authentication

Removed the social buttons, styling and provider-specific auth code from `frontend/src/main.jsx`, `frontend/src/styles.css` and `frontend/src/auth.js`. Updated `frontend/README.md` and the Pages preview test to reflect email/password-only authentication. Three Playwright tests, the Pages build and diff checks passed. Next step is owner review in the local preview.

## 2026-12-08 · Email input assistance

Added the shared email field in `frontend/src/main.jsx` and styled the domain buttons in `frontend/src/styles.css`. The Pages preview test covers keyboard selection, registration at 320px, and a manually entered custom domain on password reset. Four Playwright tests, the Pages-mode build and diff checks passed. Next step is owner review in the local preview.

## 2026-12-08 · GitHub Pages frontend release

Committed and pushed the approved frontend updates as `8678109`. The Pages-mode build, four scoped Playwright tests and staged diff checks passed. GitHub Actions run `48168188242` deployed successfully. Verified English and Arabic RTL landing pages and all four email suggestions in the published login form. The released login had no social sign-in controls. Next milestone is hosted profile and report persistence with synthetic demo data and owner-only rules.

## 2026-12-09 · Private report library and OCR review

Updated the assessment, report parsing and preview, medical library, patient storage and workflow navigation components. Matched the existing Figma card layouts with live file previews and explicit save controls. Used the current mobile OCR frame at node `7578:6084` in the mobile design copy because the original documented node no longer resolved. Report metadata editing and simulated-error controls shown in the reference were outside the approved flow. Added Playwright coverage for a multi-page report, conflicting values, retry after a lost save acknowledgment, storage isolation, a PNG, a scanned PDF and Pages-mode behavior. Next step is review in the local emulator demo before a separate release.

Verification on 9 December 2026 passed all 10 Playwright scenarios, the Pages-mode production build and `git diff --check`. Desktop and mobile screenshots were reviewed against the Figma references. The physical camera path and live Firebase Storage were outside this run.

## 2026-12-09 · Report autofill

Updated `frontend/src/report.js` to read explicitly labeled age, group PDF text into physical rows and distinguish cholesterol results from adjacent reference limits. Updated `frontend/tests/demo.spec.js` for source-labeled age, cancellation, lipid results and reference-only cases, and updated the AI service usage notes. Browser verification on the supplied synthetic report filled age 41 and total cholesterol 218 with pressure and exercise heart rate blank. The public Quest sample filled 164. The Labcorp dashboard-style sample still needs manual entry. Eleven Playwright tests, the Pages build and diff checks passed. Next step is owner review in the local preview.

## 2026-12-09 · Assessment keyboard entry

Updated `frontend/src/assessment.jsx`, `frontend/src/assessment.css`, the frontend package manifest and lockfile, and `frontend/tests/demo.spec.js`. Patients can type measurements in manual entry and after OCR. The review accepts ages below 29 and shows missing measurements. The model requires all four inputs and ages 29–77. Checked the local Cleveland file and matched the UI eligibility to `ai-service/app.py` and the AI service README. Twelve Playwright tests, the Pages build and diff checks passed. The local demo is ready for owner review. A model that can run without a measured exercise heart rate remains a separate research step.

## 2026-12-09 · Typing during report reading

Updated the assessment component, browser test and frontend dependencies. Replaced the numeric formatter with native text fields, kept input enabled during OCR, retained manual edits when results arrived and accepted Arabic-script digits on confirmation. Twelve Playwright tests, the Pages build and the diff check passed. The local preview is ready to retest. Physical keyboard behavior on the reported device remains unverified.

## 2026-12-09 · Assessment wording and report consent

Updated the assessment, dashboard, report library and browser tests. Both entry paths require an explicit save. The library can cancel a selected file or delete a saved one after confirmation. The browser suite verified those actions, both assessment notices and the partial-measurement gate. Twelve tests, the Pages build and diff checks passed. Changes remain local for review.

## 2026-12-09 · Assessment field padding

Updated the assessment styles, shortened the manual field placeholder and checked the computed left and right padding in the browser tests. Three scoped Playwright tests and the diff check passed. Review the updated fields in the local preview.

## 2026-12-09 · Numeric-only assessment entry

Updated the shared assessment field handler and browser regression test. Both measurement flows reject nonnumeric edits and preserve decimal and Arabic-script entry. Two scoped Playwright tests and the diff check passed. The change is ready for local review.

## 2026-12-09 · Missing blood-pressure guidance

Updated the shared assessment UI, styles and browser test. Patients can skip blood pressure, review available measurements and return to enter the reading. The inference contract still requires measured pressure and preserves missing data. Added blood-pressure measurement guidance and an emergency notice. Twelve browser tests, the Pages build and diff checks passed. The local preview is ready for review.

## 2026-12-09 · Blood pressure guide link

Replaced the external guide link in `frontend/src/assessment.jsx` after the previous address failed for the owner. Verified the CDC destination by clicking the link in the local app and checking its heading. The replacement is ready for the next approved release.

## 2026-12-09 · Animated assessment results

Updated the assessment component and styles and added Motion for entry animations. Updated Vite to isolate dependency caches between preview modes. Verified the result with the local model at 320, 402 and 1440 px and checked reduced-motion behavior. Twelve Playwright tests, the Pages build and diff checks passed. The redesign is ready for local review.

## 2026-12-09 · Assessment sidebar waves

Updated the assessment styles and marked both existing wave assets decorative. Verified motion, reduced motion, matching desktop panel heights from 851 to 1920 px, and the 402 px layout. Twelve browser tests, the Pages build and diff checks passed. The update is available locally.

## 2026-12-09 · React Bits and Aceternity UI motion

Added `frontend/src/ui/fade-content.jsx` and `frontend/src/ui/wavy-background.jsx`. The first adapts React Bits Fade Content with GSAP; the second adapts Aceternity UI Wavy Background with `simplex-noise`, drawing two continuously moving blue wave layers inside the desktop assessment sidebar. Added GSAP and `simplex-noise` dependencies. The canvas resizes with its container, stays decorative, and stops animation for reduced-motion settings. Removed the extra pause control so the sidebar stays aligned with the reference design. Reviewed the local 1440 × 1000 screenshot: waves are visible within the correctly bounded sidebar. The Pages-mode build passed after the final stacking and color adjustment; the 12-test browser suite passed before that final adjustment. Vite reports large-chunk and Motion `use client` directive warnings. Changes remain local; no commit or push was made.

## 2026-12-09 · Clinical number readability

Kept the existing locally bundled Cairo font for the bilingual landing and current English clinical screens. Updated `frontend/src/assessment.css` so measurement controls and reviewed CSV values use at least 16 px text, 1.5 line height and tabular lining numerals. Confirmed the existing UI already normalizes Arabic-script digits before measurement validation. No browser tests were run for this typography adjustment; the existing Pages-mode build had passed earlier in this session before this CSS-only change.

## 2026-12-09 · IBM Plex bilingual fonts

Replaced Cairo with locally hosted IBM Plex Sans and IBM Plex Sans Arabic after the owner's direction. Added the four used weights for each script through Fontsource and applied the Arabic family to `:lang(ar)` content. The Pages-mode build passed. A manual local browser check confirmed that the Arabic landing resolves to IBM Plex Sans Arabic and the English assessment resolves to IBM Plex Sans; assessment inputs compute to 16 px with tabular lining numerals. No new Playwright tests were run. Updated the project status and handoff; no publish or push was made.

## 2026-12-09 · Cursor-responsive assessment waves

Enhanced `frontend/src/ui/wavy-background.jsx` with a third translucent wave layer, smoothed pointer tracking, a local blue glow and a gentle nearby wave bend. Added a top-edge mask in `frontend/src/assessment.css` to blend the waves into the sidebar. The wave remains decorative, clipped to its panel and disabled for reduced-motion settings. Build and pointer-response verification are pending.

## 2026-12-09 · Animated cursor and Background Boxes

Added the reusable `frontend/src/ui/background-box.jsx` spotlight interaction to the assessment cards and landing feature/privacy tiles. Added `frontend/src/ui/global-cursor.jsx` to the landing and main application roots, with a GSAP-smoothed ring that expands on interactive targets. The native text-entry cursor remains visible in editable fields; the custom cursor is disabled for coarse pointers and reduced-motion settings. Removed the canvas-drawn cursor ring so the wave glow does not duplicate the global cursor. The Pages-mode production build and `git diff --check` passed. Manual local browser checks confirmed card hover highlighting, cursor states, the native text cursor, no horizontal overflow at 402 px, and no page errors. A local card screenshot is at `/tmp/medlink-background-boxes.png`. Updated STATUS and HANDOFF. No Playwright suite, commit, push or deployment was run.

## 2026-12-09 · Scrub controls and animated assessment navigation

Updated `frontend/src/assessment.jsx` and `frontend/src/assessment.css`. Added a small handle inside each clinical input: drag adjusts a value already entered, arrow keys fine-tune it, and the text input remains available for direct numeric typing. Empty fields remain empty until the patient types; existing numeric filtering and Zod validation remain in place. Replaced the assessment's mixed icon files with one consistent inline blue stroke set, including the sidebar, measurement fields, skip state and guidance. Added staggered sidebar navigation motion, a softly animated glow and orbital rings, active-link shimmer and hover movement. Reduced-motion styles turn these loops off. `npm run build -- --mode pages --base=/MedLink/` and `git diff --check` passed after the changes. No browser tests were run. Next: review the local assessment preview on port 5188 and give feedback before considering publication. No commit, push or deployment was performed.

## 2026-12-09 · Gradient H1 typography

Updated `frontend/src/typography.css` with a shared navy-to-blue gradient for every H1 across the app. Updated `frontend/src/ui/animated-design.css` to bring Masked Heading into the same palette without removing its reveal animation. Added a solid system-color fallback for forced-colors mode. The Pages-mode build and `git diff --check` passed. No browser tests were run. The change remains local and unpublished.

## 2026-12-09 · Assessment button spacing and centering

Updated `frontend/src/assessment.css` so the assessment action rows have a 12–16 px gap, 48 px minimum button height, consistent horizontal padding and centered labels. Narrow assessment layouts stack the main actions at full width. The Pages-mode build and `git diff --check` passed. No browser tests were run. No commit, push or deployment was performed.

## 2026-12-09 · Assessment reveal, progress and result motion

Adapted React Bits Ferrofluid and Hold Button into reusable local UI components and applied them to the research assessment: animated review-card reveal with focus/scroll, staggered measurement cards, a model-running status/progress treatment, and an animated result with cursor-reactive blue fluid. The sample action retains quick-click behavior alongside hold-fill. Existing Aceternity UI inspired Background Boxes and sidebar waves remain in the page. Age entry and scrubbing remain capped at 130; the demo model still supports 29–77 and warns outside that range. Changed `frontend/src/assessment.jsx`, `frontend/src/assessment.css`; added `frontend/src/ui/ferrofluid.jsx`, `frontend/src/ui/ferrofluid.css`, `frontend/src/ui/hold-button.jsx`, and `frontend/src/ui/hold-button.css`. `npm run build -- --mode pages --base=/MedLink/` and `git diff --check` passed. No browser interaction tests were run. Next: inspect hold/tap, focus and scrolling, visual contrast over WebGL, reduced-motion behavior and mobile layout in the local preview. Changes remain local with no commit, push or deployment.

## 2026-12-09 · Per-entry Random Forest score and blue reset glow

Trained the agreed scikit-learn Random Forest on the bundled UCI Cleveland cohort and refreshed the local inference service. The result gauge now animates the model's per-entry class score; the fixed holdout result remains separate at 73.8% (45/61). Three valid synthetic entries returned different scores (67.8%, 74.5%, 70.9%); an out-of-range request using 400 mmHg and 500 bpm returned HTTP 422. Input limits now reflect the model training partition: age 29–77, systolic pressure 94–200 mmHg, cholesterol 126–564 mg/dL, peak exercise heart rate 71–202 bpm. The age editor still accepts through 130. Updated `frontend/src/assessment.jsx`, `frontend/src/styles.css`, `ai-service/app.py`, `ai-service/train.py`, `ai-service/evaluation.json`, `ai-service/README.md`, root `PRD.md`, `docs/PRD.md`, `docs/09-Testing/DEMO-QA.md`, `docs/FIGMA-SCREEN-AUDIT.md`, `docs/STATUS.md` and `docs/HANDOFF.md`. Added drifting blue and cyan ambient glows behind the reset card, a soft blue card shadow and reduced-motion handling. The score is an uncalibrated model output, not a patient's actual disease probability or a diagnosis. The Pages-mode production build and `git diff --check` passed; no browser visual review was run. Local model service was restarted on port 5187. No commit, push or deployment was made. Next: review the reset backdrop and assessment result visually at desktop and mobile sizes.
## 2026-12-09 · Animated account loading state

Updated `frontend/src/workflow.jsx`, `frontend/src/workflow.css` and `frontend/src/styles.css`. The profile-loading and load-error screens now use a centered full-width layout with a MedLink ECG loader, orbit rings, blue/cyan ambient glows, shimmer, and an animated error card with working Retry and Log out controls. Reduced-motion preferences suppress continuous movement. Explicit zero-margin document-root and profile-page rules remove the 16px top gap. `npm run build` and `git diff --check` passed. No browser interaction or visual checks were run. No tests, commit, push or deployment were performed. Next: review both states in the local account preview, including small screens and reduced-motion behavior.

## 2026-12-09 · Local route review

Checked `/`, `/login`, `/register`, `/forgot-password`, `/assessment` and `/account` on the local Firebase-auth and emulator previews. All public routes returned HTTP 200 with no browser page errors; a clean unsigned `/account` visit redirected to `/login`. The provided signed-in `/account` screenshots show the loading state because the account flow waits for `getDoc(patients/{uid})`; there is no timeout, so a pending Firestore request hides the internal Home, Medical Profile, Reports and Settings pages indefinitely. Cloud Firestore rules/resource readiness remain unverified. NFC is an unavailable-demo placeholder. `npm run build` passed. The full Playwright run reported 1 passed, 8 failed and 3 skipped: assessment textboxes are announced as their unit placeholders rather than measurement labels, while other failures include stale Back-link and result-copy selectors. No app code or Firebase cloud state was changed. Next: inspect the authenticated Firestore response, add a bounded profile-load timeout, repair field accessible names and refresh assertions, then rerun affected browser flows.

## 2026-12-10 · M1 PR #1 verification

Read-only discovery, then verification of PR #1 (`chore/medlink-stabilization`, 3 commits, 90 files; most of the size is checkpoint `446b541`, not the stabilization fix). Against the running Auth/Firestore/Storage emulators, Flask on 5187 and emulator Vite on 5188, the full Playwright suite reported **13 passed, 3 skipped**. With `MEDLINK_PAGES_QA_URL` pointing at a Pages-mode, emulator-backed Vite on 5190, the three Pages tests and two landing tests **passed (5/5)**. The Pages build, `tsc --noEmit` and `npm audit --omit=dev` (0 vulnerabilities) passed. `tsc` checks no files because `checkJs` is false.

The assessment accessible-name finding from the 2026-12-09 drift report is already fixed in code: the textboxes are announced as Age, Resting systolic blood pressure, Total cholesterol and Maximum heart rate achieved. Added a regression assertion in `frontend/tests/demo.spec.js`. Removing both label associations makes it fail, which confirms it catches the original defect. Removed a commented-out line and fixed indentation in the four test files changed by `ccca94a`; no assertion was weakened.

Added `.github/workflows/pr-checks.yml` for pull requests to `main`. It installs and audits dependencies, builds both modes, and fetches the public UCI files, checking them against SHA-256 hashes that match the local data. It then retrains and fails unless the committed holdout (45/61 and its confusion matrix) reproduces, and runs both Playwright suites under `firebase emulators:exec`. YAML parsing and the retrain-reproduction check passed locally. The workflow itself has not run on GitHub yet.

The historical 77% figure is the earlier AutoGluon WeightedEnsemble_L2 (47/61) on a different, non-deduplicated split. See `git show 3839de6:ai-service/evaluation.json`. It is not directly comparable to the Random Forest's 73.8%. The VA 77.5% equals VA positive prevalence.

Self-review only; no independent reviewer agent was used. No commit, push or deployment. Next: owner decision on committing and pushing the CI and test changes to PR #1, then confirm the first CI run.

## 2026-12-10 · Phase 1 emergency data contract (no UI)

Branch `feat/p1-emergency-contract`, cut from the verified PR #1 tip `4a21485`.

- **Changed files:** `firestore.rules`; `frontend/src/patient-data.js` (exports `db`); new `frontend/src/emergency-data.js`; new `frontend/tests/emergency.spec.js`; docs `06-Firebase`, `08-NFC`, `10-Decisions`, STATUS and HANDOFF.
- **Contract:** `patients/{uid}` holds `sharing` and the canonical `emergency` values. `emergencyOwners/{token}` is a private, immutable tombstone. `emergencyProfiles/{token}` is the public projection, readable only by exact `get` and only while the private record still publishes that token with consent and matching values. The field allowlist and enum values are hardcoded in the rules, and the consent version is pinned to 1.
- **Architectural finding:** Firestore rules allow at most 1,000 expressions per request. A strictly validated maximum-size record cannot be validated in one request. Rules therefore validate only changed groups, and the client commits field groups in separate atomic steps: withdraw first, then additions, then the final sharing state. Each commit is consistent. The worst case (all 20 slots at maximum length) passes. All requirements are still enforced by rules alone.
- **Tests (emulators, synthetic data only):**
  - `emergency.spec.js`: 14 passed, stable over repeated runs.
  - Full local suite: 27 passed, 3 Pages tests skipped by design.
  - Pages-mode suite: 5/5 passed.
  - Both builds and `npm audit` (0 vulnerabilities) passed.
  - Mutation checks: weakening the read re-check, the hardcoded allowlist, token retirement or the consent rule each made the suite fail. Rules were restored afterwards.
- **Independent review:** a separate code-reviewer agent first returned CHANGES REQUIRED (2 Medium, 3 Low). After fixes and a re-review it returned APPROVED with 2 Low items, and both were fixed. The final fixes were verified by tests, not re-reviewed.
- **Not done:** no UI, no deployment, no commit, no PR, no merge.

**Phase 1 publication · verified 2026-12-10:**
- Committed `e9fccca` (code) and `cbef940` (docs) on `feat/p1-emergency-contract`.
- Opened stacked [PR #2](https://github.com/7asSsn/MedLink/pull/2) into `chore/medlink-stabilization`. It is open and not merged.
- `pr-checks.yml` previously ran only for PRs into `main`. It now also runs for the stabilization branch.
- GitHub Actions run `48640529467` on `cbef940` succeeded:
  - E2E against the Firebase emulators: 27 passed and 3 skipped, including all 14 `emergency.spec.js` tests.
  - Pages-mode suite: 5 passed.
  - Audit found 0 vulnerabilities, and the UCI hash check and the model holdout reproduction (45/61) passed.
- Nothing deployed to Firebase. Phase 2 not started.

## 2026-12-10 · Phase 2 Manage Visibility and Emergency Profile Preview

Branch `feat/p2-visibility-preview`, cut from the PR #2 tip `7d24e3c`. Uncommitted.

- **Phase 1 gate:** the independent reviewer approved the consent version pin and withdraw-first ordering. The 3 skipped tests are `pages-preview.spec.js` (need `MEDLINK_PAGES_QA_URL`); they passed in the Pages-mode run (CI `48640529467`: 5 passed).
- **Changed files:** new `frontend/src/emergency-mapping.js`, `emergency-visibility.jsx`, `emergency-visibility.css` and `frontend/tests/visibility.spec.js`. Small edits to `workflow.jsx` (views 13 and 14), `dashboard.jsx` (NFC & Emergency nav and Preview button) and `patient-pages.jsx` (Manage Visibility and Privacy & Access links). Rules and `emergency-data.js` are unchanged.
- **Behaviour:** sharing and every field off by default. Consent is required and explains the bearer link. Full name and Note for responders are separate toggles. Stop sharing asks for confirmation and revokes immediately. The preview separates "Your changes" from "Published", which is read only through `readEmergencyProfile`. Over-limit or invalid groups are blocked with a reason, never truncated. An out-of-date notice appears after Medical Profile changes. Writes lock the UI until they settle. Loading, empty, error (fixed messages, Retry), saving and success states are covered. The Pages preview shows an unavailable notice.
- **Figma deviations (requirements win):** no AI Heart Risk row; switches off by default; added Full name, Note, consent and Stop sharing; draft/published switch; "Show published Medical ID" replaces "Open Patient Medical ID" (responder page is Phase 3); the mobile Manage screen hides the inline preview; IBM Plex kept instead of Inter.
- **Tests (emulators, synthetic data):** `visibility.spec.js` 11 passed. Full suite: 38 passed, 3 skipped. Pages-mode: 5 passed. Both builds and `git diff --check` passed.
- **Independent review:** first CHANGES REQUIRED. Findings: 1 High (Save re-enabled while a timed-out write was still running; Phase 1 rules already prevented an orphaned live token), 2 Medium (success after a failed reload; a "published" badge over an unreadable profile) and 2 Low. All were fixed with tests, and the re-review returned APPROVED.
- **Unresolved:** (Medium, accepted) a write that never settles keeps controls locked until reload. The failed-save test covers the read-failure path; the slow-save test covers write delay. "Other" condition has no description, so Chronic conditions cannot be shared with it. No automatic republishing. Responder page and NFC tag management are later phases.
- **Next:** owner approval to commit and push, then a stacked PR into `feat/p1-emergency-contract`.

## 2026-12-10 · Phase 2 design pass and agent team

- Phase 2 design pass complete and independently APPROVED after three review rounds (see [testing review log](09-Testing/README.md)). Changed code files: `frontend/src/emergency-visibility.jsx`, `emergency-visibility.css`, `frontend/tests/visibility.spec.js`, plus the earlier Phase 2 files. Still uncommitted on `feat/p2-visibility-preview`.
- Evidence: `visibility.spec.js` 15 passed; full suite 42 passed, 3 skipped; Pages tests 5 passed when run separately; stress run 58 passed; builds pass. Known unexplained flake at `emergency.spec.js:199`, not reproduced.
- Five Sub-Brain agent definitions created in `.claude/agents/`: medlink-design-frontend (sonnet, medium), medlink-architecture-backend (sonnet, medium), medlink-ai-ml (sonnet, medium), medlink-review-qa (sonnet, high, read-only tools), medlink-knowledge-docs (haiku, low).
- Concise `CLAUDE.md` added as the Master Brain index with model-routing rules. Opus reviews were invoked via per-call model override.
- Design rules recorded in the [design system](04-Design-System/README.md). Next: owner approval to commit and open a stacked PR.

## 2026-12-11 · Phase 4 NFC Management and Integration

Owner approved Phase 4 today. Branch `feat/p4-nfc-management` from `main` `cd2caa6` (Phase 3 merged as PR #6; Pages preview redeployed and verified: `/e/` serves noindex, strict-origin referrer and the preview-only notice, with no Firebase calls).

- **Built:** `frontend/src/nfc-screen.jsx`, `nfc-screen.css`, `nfc.js` (pure module); dashboard card opens the screen; `scripts/staging-lan.sh`, `frontend/vite.staging.config.js`; `VITE_EMULATOR_PROXY` in `auth.js` and `patient-data.js` (dev only); NFC guides in `docs/08-NFC`. Dependencies: `qrcode-generator` 2.0.4, `jsqr` 1.4.0 (dev).
- **Frozen:** Phase 1 contract (`emergency-data.js`, `firestore.rules`, `storage.rules`) and Phase 3 medical-id files unchanged.
- **Owner decisions:** QR fallback approved; physical NFC pending hardware (no card yet); hosted staging not approved, local LAN staging used. See [decisions](10-Decisions/README.md).
- **Tests run:** full Playwright suite 83 passed, 4 skipped (Pages-QA only), 0 failed. `nfc.spec.js` 18 tests, all simulated hardware; real hardware tests 0. `npm run build` and Pages build passed. LAN staging journey in Chrome device emulation (not real Safari) passed. Three `pages-preview.spec` tests fail identically on the Phase 3 baseline (needs emulator-wired Pages build; not a regression). NFC Pages preview not opened in a browser.
- **Review:** Sub-Brain 04 (Opus) CHANGES REQUIRED (4 Medium, Lows); all fixed. Re-review APPROVED.
- **Usage:** Sub-Brain 01 Sonnet (~490k tokens, build and fixes); Sub-Brain 04 Opus (~89k, first review); Sub-Brain 05 Haiku (this docs pass). Codex unavailable (usage limit).
- **Open:** physical card checklist (owner); real iOS Safari and Android devices (NFR-06); HTTPS deployment for card writing (approval); dev-only write allowance in DEV builds; bundle still includes Firebase Auth and Storage on `/e`; Arabic review; no automated test for the post-failed-reread state.
- **Next:** owner reviews the Phase 4 PR (no merge without approval); owner runs the physical checklist when a card is available. Phase 5 not started (needs approval). PR #4 stays open until the Codex usage limit resets (after 2026-12-12 22:50).

## 2026-12-11 · Product-quality audit

- **Work:**
  - Main Brain: diagnosis, medication source research, AGENTS.md principles, backlog.
  - Sub-Brain 01 (Sonnet): Blood Type & Conditions rebuild, full walkthrough and P1/P2 fixes.
  - Sub-Brain 04 (Opus): review, CHANGES REQUIRED (4 Medium, 8 Low), all fixed, then APPROVED with 3 Low follow-ups (one fixed, two in BL-11).
- **Changed:** `blood-conditions.jsx`, `conditions.js`, `workflow.jsx/.css`, `emergency-mapping.js`, `emergency-visibility.jsx`, `patient-pages.jsx/.css`, `dashboard.jsx/.css`, `main.jsx`, `styles.css`, specs, and docs (AGENTS.md, MEDICATION-CATALOG, BACKLOG, PRODUCT-AUDIT, STATUS, HANDOFF, decisions).
- **Tests actually run:**
  - Full suite: 93 passed, 4 skipped, 0 failed.
  - Changed specs after the final wording fix: 36 passed.
  - Pages-mode QA: 3 passed (run by Sub-Brain 01).
  - Both builds pass.
- **Not verified:** a real screen reader; Arabic in the patient app (none exists); OCR and AI result states were not re-walked (unchanged, covered by existing specs).
- **Next:** owner PR review; medication catalog decisions D1 and D2.

## 2026-12-12 · Medication catalog

- **Work:**
  - Main Brain: PR #8 merge and Pages check, RxNorm download and MD5 check, MD5 verification added to the build, docs.
  - Sub-Brain 03 (Sonnet): index build script, Wikidata query, search module.
  - Sub-Brain 01 (Sonnet): combobox UI. It hit a network failure and was resumed.
  - Sub-Brain 04 (Opus): CHANGES REQUIRED (High: brand names matched unrelated drugs through fuzzy search; Medium: mid-word truncation; Medium: US names on products), all fixed, then APPROVED; follow-ups on shortening and source labels done before commit.
- **Tests actually run:** full suite 119 passed, 4 skipped, 0 failed (Master Brain run); both builds pass; the index rebuild was byte-identical.
- **Not verified:** real devices or a screen reader; Arabic labels are unverified Wikidata content (labelled as such in the app).

## 2026-12-12 · Concept A motion and HTTPS staging setup

- **Motion:**
  - Sub-Brain 01 (Sonnet) implemented it.
  - Sub-Brain 04 (Opus): CHANGES REQUIRED, all fixed, then APPROVED.
  - Master Brain: full suite 128 passed, 4 skipped, 0 failed.
  - Videos come from the demo tab only, without ffmpeg (the download was not approved).
- **HTTPS staging (owner-approved, free plan):**
  - Firebase project `medlink-staging-a90e4b` and a web app created; a staging build (git-ignored env) is ready.
  - Production `medlink-78a7e` and GitHub Pages are untouched.
  - Waiting for the owner's Google sign-in in the browser pane to enable Firestore (eur3) and email/password sign-in; nothing has been deployed yet.
- **LAN staging:** restarted from `main` `7d92db5`; the medication autocomplete checks passed (8/8, phone-sized Chrome).
- [2026-12-12 · Design and motion pass](2026-12-12_design-motion-pass.md)

## 2026-12-18 — Submission candidate update

The approved interactive landing page is integrated with the bilingual emergency preview. This revision also includes assessment, report, workflow, account navigation and translation updates, with regression coverage in audit-highs.spec.js and pages-preview.spec.js. See the commit file list for all paths.

The frontend build and typecheck passed. The earlier landing and localization run passed 11 tests. The full suite was not repeated for this revision. The demo rehearsal script still needs updated anatomy selectors and six-input assessment steps. Verify a signed-out synthetic emergency link on HTTPS before writing a physical card. Deployment is separate.
