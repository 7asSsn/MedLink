# Status

**19 December 2026 university staging.** [Changes and evidence](11-Session-Logs/2026-12-19_university-staging.md). Pinned Flask entry point, staging build and retryable synthetic deletion. 86 targeted browser tests, 15 Python tests and 6 report tests passed locally. Next obtain billing approval for medlink-staging-a90e4b. Hosted acceptance and physical NFC pending.

**18 December 2026 verification.** [Session log and changed files](11-Session-Logs/2026-12-18_submission-verification.md). Checked model startup, retraining, AI outage and static preview. 14 Python and 9 Node tests passed. Playwright passed 295 main and 6 Pages executions. Four mode-specific skips in the main run ran under Pages. The model missed 85%. Next verify an isolated HTTPS demo and physical NFC. Hosted services remain unverified.

MedLink runs from `frontend/`. The React app is connected to the development Firebase project. It implements registration, login, password-reset requests, email-verification requests and a guarded account route with a seven-step profile setup preview.

Browser testing with a synthetic Firebase account confirmed login, redirection, the unverified-account gate and sign-out. The source records that a production build passed. Verification-link delivery to a real mailbox and the full verified-account journey remain untested. Setup data is held in memory and disappears on reload.

See the [Elephant-Goldfish drift report](2026-12-07_DRIFT_REPORT.md) for implementation gaps and [handoff](HANDOFF.md) for the next milestone.

## Arabic and RTL localisation · 2026-12-13

On branch `feat/arabic-rtl`, Claude continued while Codex quota was exhausted. A shared i18n core (`frontend/src/i18n/index.js`, English text as keys, per-area Arabic dictionaries) and Arabic RTL support now cover all routes except `/e/`, which stays light. Stored values remain English canonical. Checkpoint `7db4d64` preserves all prior uncommitted Codex and Claude work; backup branch `checkpoint/codex-wip-2026-12-13`. Commits `4145fa3`, `63fe62b` and `fbfb9b7` (review fixes). The full Playwright suite passed with 222 tests, 0 failed and 4 skipped; the build passed. Widths 320 and 1024 px, reduced motion and keyboard use were not checked in Arabic. Sub-Brain 04 returned CHANGES REQUIRED with no Critical or High findings; fixes are in `fbfb9b7` and re-verification is requested. Open: one assertion in `tests/landing.spec.js:86` needs an owner decision, and native-Arabic review of consent and medical wording is recommended. Nothing pushed or merged. Details: [session log](11-Session-Logs/2026-12-13_claude-fallback-arabic-rtl.md) and [handoff](HANDOFF.md).

## Random Forest assessment demo

**Update 2026-12-15:** the model is now `medlink-random-forest-6f-v2` with six inputs (adds sex and chest pain type, owner decision): Cleveland holdout 83.6% (51/61, reused once after the input change), five-fold CV 75.6% ± 2.7 (primary estimate), Hungary 74.8%, VA 81.4%. The text below describes the earlier four-input model. The local assessment route accepts four confirmed numeric values and calls a loopback Flask service running a scikit-learn Random Forest trained on the four matching UCI measurements. On the fixed Cleveland holdout, it classified 45 of 61 historical records correctly (73.8%; ROC AUC 0.794). Five-fold training-only CV accuracy was 62.4%, below the Logistic Regression baseline at 69.0%. External accuracy was 58.1% on eligible Hungarian records and 77.5% on VA records (equals the VA positive-class rate; balanced accuracy 0.59, so it does not indicate skill); no Swiss records had all four inputs. This misses the 85% project target and is research-demo evidence only, not clinical validation or an individual accuracy estimate. Dataset source, feature mapping and reproduction steps are in the [AI service README](../ai-service/README.md); full metrics are in [evaluation.json](../ai-service/evaluation.json).

The result card now animates the Random Forest's per-entry class score in a circular gauge, while showing the fixed Cleveland holdout accuracy separately as 73.8% (45/61). The per-entry score is an uncalibrated model output, not a personal disease probability or diagnosis. The input remains editable through age 130, but inference is allowed only inside the observed training ranges for all four fields. The reset-password page now has an animated blue/cyan glow and a soft blue card shadow. The Pages-mode build and inference smoke checks passed; the visual browser review remains pending. Details are in the latest [session log](11-Session-Logs/README.md).

## Local QA demo

The emulator-backed app supports saved setup, dashboard section search, direct profile edits, private report upload and removal, report OCR, and the latest saved research assessment. [QA evidence and remaining gaps](09-Testing/DEMO-QA.md)

## Public GitHub Pages preview

The existing React screens are available at [MedLink preview](https://7asssn.github.io/MedLink/) from the public [MedLink repository](https://github.com/7asSsn/MedLink). The hosted preview has no Firebase configuration or Flask inference endpoint. Verified the live login, registration and password-reset navigation. The assessment regression test passed locally against Flask.

On 7 December 2026, linked the Pages preview to Firebase Email/Password Authentication. The latest deployed bundle reached Firebase from the browser. A synthetic account completed registration, received a verification email, redeemed the link and signed in through Firebase. The Pages build keeps medical profile storage, report storage and Flask inference disconnected.

## Frontend after email verification

The published Pages-mode frontend opens profile setup after Firebase verifies the account. The setup flow leads to the Dashboard, Medical Profile overview and My Account. The preview draft belongs to the signed-in user in the current tab, survives reload and is cleared on sign-out. Pages preview uploads and cloud writes are disabled. The GitHub Pages deployment serves commit `f7c8744`. A signed-in browser opened Personal Information on the live site.

## Emergency contacts UI

The contact form supports selectable countries, country-specific validation, E.164 storage and required custom descriptions for Other relationships. The Pages QA test checks the implemented account and assessment screens at four viewport widths for horizontal overflow and form-control clipping.

The contact and dropdown changes are live on GitHub Pages from commit `9141ccb`. The deployed form showed the UK prefix after country selection and required the additional relationship field after choosing Other.

## Landing page and allergy picker local preview

The public root now has a React Landing Page locally, using the NFC-first desktop Figma frame, original assets and a responsive adaptation for mobile. Navigation reaches the page sections and account routes. The responder example uses synthetic data. The Allergy Type menu uses the supplied SVG as its visual reference and supports pointer and keyboard selection. Both changes are local only, by owner choice. The published GitHub Pages build is still `9141ccb`.

The local landing hero now uses a 16px primary button label with both hero buttons at 46px tall. Browser measurements and the Playwright landing navigation test passed.

The local landing page has an Arabic RTL version at `?lang=ar` and a language link in the header. It uses Cairo in both languages. Both Playwright landing tests and the Pages-base build passed. Authentication and signed-in screens are still in English.

The local preview now uses shared field colors and a 999999px radius across auth, onboarding, search, account and assessment fields. English headings capitalize every word. Three Playwright tests passed, including computed style checks across the signed-in flow, and the Pages-base build passed.

Cairo is the shared typeface across the local app. The password visibility icon uses the field text color, and the Arabic landing fits at 320px after constraining the header button decoration. Both landing tests, the auth-emulator walkthrough and the Pages-base build passed.

The local desktop login and registration forms now show the existing Facebook, Google and Apple controls below the account link. The auth walkthrough checked their visibility on desktop and mobile, and the Pages-base build passed. Live provider sign-in was outside this check.

The local preview uses #001B35 for primary text and headings and #013A67 for descriptions and fields on light backgrounds. The login and landing checks verified the exact colors. The auth walkthrough also confirmed that Pages preview returns the email/password-only message for Google sign-in. Three Playwright tests and the production build passed.

The local Pages-mode build now calls Firebase OAuth for Google, Facebook and Apple. All three provider popups created synthetic accounts and reached setup in the Auth emulator. The six-test suite and Pages-mode build passed. The live Firebase project currently lists Email/Password as its only enabled provider. Its Google support-email picker does not list the owner-selected address. Facebook and Apple developer credentials are pending.

On 8 December 2026, removed Google, Facebook and Apple sign-in from the local desktop and mobile frontend at the owner's request. Email/password, email verification and password reset remain the supported authentication flow.

The local login, registration and password-reset forms share an email field with an email keyboard hint, browser autofill and optional domain suggestions after typing @. Four Playwright tests and the Pages-mode build passed.

## Bilingual frontend release

Published commit `8678109` to GitHub Pages through Actions run `48168188242`. The release includes the bilingual Cairo landing, email/password-only authentication, email-domain suggestions and onboarding UI changes. The Pages build and four scoped browser tests passed before deployment. Firebase Auth serves the public preview. Clinical profile persistence, private reports and Flask inference remain local demo workflows.

## Private report library and OCR review

The local demo shows the source document and editable candidates before confirming measurements. Direct assessment import reads the file in the browser. A verified patient can explicitly save a PDF, JPG or PNG to My Reports. Library uploads save directly to owner-scoped Storage and can be reopened for OCR. The Pages-mode preview reads reports in the browser and explains that saving and inference are unavailable. The changes have not been deployed.

The local report importer fills explicit age and supported measurements from the source. It reads PDF text by row and separates lipid results from adjacent upper reference limits. Verified the owner's synthetic sample at age 41 and cholesterol 218 mg/dL, plus the public Quest sample at 164 mg/dL. The public Labcorp dashboard-style sample still needs manual entry. The full 11-test suite and Pages build passed.

## Assessment keyboard entry and missing measurements

Manual entry and OCR review use native inputs and Zod validation. Typing is available during report reading, and autofill preserves manual edits. Validation accepts Western and Arabic-script digits. Whole ages from 0 to 130 can be reviewed. The form preserves missing values as missing and enables Cleveland inference only for ages 29–77 with all four measured inputs. Updated the assessment component and styles, frontend dependencies and browser tests. Twelve Playwright tests and the Pages build passed locally.

## Assessment wording and report consent

The result and dashboard identify the research assessment as informational. The form explains how to identify a measured peak exercise heart rate. Missing measurements stay blank and block inference. Both report entry points require an explicit save, and My Reports offers confirmed deletion. Twelve browser tests and the Pages build passed locally.

Assessment measurement inputs have 24 px of horizontal padding in manual entry and OCR review. Three scoped browser tests passed.

Assessment fields reject letters, units and other nonnumeric text during entry. Two scoped browser tests passed.

Manual entry and OCR review now offer a missing blood-pressure option, measurement guidance and an emergency notice. The review identifies missing values and the current model requires all four measured inputs. The 12-test browser suite and Pages build passed locally.

The assessment links to the CDC blood pressure guide. Verified the destination by opening it from the local app.

The assessment summary uses responsive measurement cards, a pending state and an animated results panel. Motion respects reduced-motion preferences. Twelve browser tests, a Pages build and result checks at 320, 402 and 1440 px passed.

The assessment sidebar uses a bounded desktop column with continuously animated canvas waves adapted from Aceternity UI and a GSAP entrance fade adapted from React Bits. Its pointer response adds a softened local glow and bends nearby wave layers; the three-layer gradient fade blends the effect into the sidebar. The new shared Background Boxes highlight follows the pointer across assessment cards and the landing feature/privacy tiles. A shared animated cursor ring follows the pointer across the landing, authentication, account and assessment screens, expands over interactive elements, and yields to the native text cursor in editable fields. Cursor animation is disabled for coarse pointers and reduced-motion preferences. Assessment measurement inputs and reviewed CSV values use 16 px text with tabular lining numerals. The bilingual landing uses locally hosted IBM Plex Sans and IBM Plex Sans Arabic. The Pages-mode production build and `git diff --check` passed. Manual browser checks confirmed hover highlights and the cursor at desktop widths, native text cursor behavior, no cursor on touch or reduced motion, no horizontal overflow at 402 px, and no page errors. Changes remain local and have not been published.

## Numeric scrubbing and animated sidebar polish

The local assessment fields now have a small drag handle inside the number input. Patients can still type numeric values directly; dragging or arrow keys only adjust an existing value and never create a guessed measurement. Measurement and sidebar icons now use a consistent blue line style and size. The assessment sidebar adds an animated glow, layered rings, staggered navigation entrance, active-item shimmer and responsive hover motion; reduced-motion preferences disable these animations. The Pages-mode production build and `git diff --check` passed. No browser tests were run for this update. It remains local and unpublished.

All application `h1` headings now use the MedLink navy-to-blue gradient, including an updated palette for the animated Masked Heading. Forced-colors mode restores a solid system text color. The Pages-mode build and diff check passed; no browser tests were run. This change is local and unpublished.

Assessment action rows now have consistent spacing, 48 px minimum-height buttons, balanced horizontal padding and centered labels. On narrow screens, primary actions stack at full width. The Pages-mode build and diff check passed; no browser tests were run. This remains local and unpublished.

## Assessment review and result motion · 2026-12-09

Reviewing values now focuses and scrolls the animated review card into view, then reveals the measurement cards in sequence. Running the demo shows a compact animated status/progress treatment; the outcome scrolls into view and layers a cursor-reactive React Bits Ferrofluid adapted to MedLink blues. The sample-values action uses the React Bits Hold Button fill interaction while preserving a normal quick tap. Existing Aceternity UI inspired Background Boxes and the animated sidebar background remain in use. Reduced-motion preferences skip the result fluid and use immediate scrolling/transitions. Age input and scrub range remain capped at 130; the separate Cleveland demo range remains 29–77 and is communicated before inference. Updated `frontend/src/assessment.jsx` and `frontend/src/assessment.css`; added `frontend/src/ui/ferrofluid.jsx`, `frontend/src/ui/ferrofluid.css`, `frontend/src/ui/hold-button.jsx`, and `frontend/src/ui/hold-button.css`. The Pages-mode build and `git diff --check` passed. Browser interaction and visual review were not run. Next: review hold/tap behavior, result legibility, pointer response and reduced-motion behavior in the local preview on port 5188. This update remains local; no commit, push or deployment was performed.
## Animated account loading state

The local account profile loader and failed-profile state now share a centered MedLink surface with animated blue/cyan glows; the loader adds orbiting pulse rings and a content shimmer, while the error view animates its entrance and keeps Retry and Log out available. Both use the existing `motion/react` dependency and respect reduced-motion preferences. Explicit zero-margin document-root and profile-page rules remove the 16px top gap. `npm run build` and `git diff --check` passed; browser visual and interaction checks were not run. The update remains local and unpublished.

## Local route review · 2026-12-09

Route smoke checks on ports 5188 (Auth/Firestore emulator) and 5189 (configured Firebase Auth) returned HTTP 200 for `/`, `/login`, `/register`, `/forgot-password` and `/assessment`; `/account` correctly redirects to `/login` in a clean unsigned browser context. In the signed-in flow, `/account` waits on `getDoc(patients/{uid})` before showing setup or the dashboard. The loader has no timeout, so a Firestore request that remains pending leaves all account pages hidden. Cloud Firestore provisioning and rules are not verified; the screenshot alone cannot identify whether the pending request is network or project configuration. The app routes Home, Medical Profile, Reports and Settings inside the protected account flow; `/account?view=profile`, `/account?view=reports` and `/account?view=settings` select those views after profile loading. The NFC navigation item only displays that NFC is unavailable in the demo.

`npm run build` passed. The full Playwright run reported 1 passed, 8 failed and 3 skipped. Failures include a real accessibility mismatch: rendered assessment textboxes expose unit placeholders (`years`, `mmHg`, `mg/dL`, `bpm`) as their accessible names instead of the visible measurement labels. Other failures use out-of-date navigation/copy assertions (including the former `← Back` label and former Cleveland accuracy wording). Route smoke checks reported no page errors. Next: add a bounded timeout and useful Firestore error details to profile loading, resolve the cloud Firestore owner-only rules/read, correct measurement accessible names, then rerun the affected page flows. No project code, Firebase cloud state, commit or deployment was changed during this review.

## PR #1 verification · 2026-12-10

On `chore/medlink-stabilization` the full local emulator suite passed (13 passed, 3 Pages tests skipped by design). The Pages-mode suite passed (5/5), and the build and dependency audit passed. Assessment fields expose their clinical labels as accessible names, and a regression test now guards this. A pull-request CI workflow (`.github/workflows/pr-checks.yml`) is added locally but has not run on GitHub. Changes are uncommitted.

## Phase 1 emergency data contract · 2026-12-10

Firestore rules and a data-access module now define the public emergency profile: separate public projection, hardcoded allowlist, default-off consent, 256-bit revocable tokens, immutable ownership tombstones and read-time re-validation. These are verified only against the local emulators: 14 dedicated tests plus the existing suites. There is no UI yet. The rules are not deployed to any Firebase project, and the work is uncommitted on `feat/p1-emergency-contract`.

Phase 1 is published for review as [PR #2](https://github.com/7asSsn/MedLink/pull/2), stacked on PR #1 and not merged. GitHub CI run `48640529467` passed: 27 E2E passed, 3 skipped, and 5 Pages-mode tests passed.

## Phase 2 Manage Visibility and Preview · 2026-12-10

Phase 1 final gate: the independent reviewer approved the last two security fixes (consent version pinned to 1; withdraw-first ordering). The 3 skipped tests are `pages-preview.spec.js`, which need `MEDLINK_PAGES_QA_URL` and passed in the Pages-mode run (CI `48640529467`: 5 passed).
Manage Visibility (`/account?view=visibility`) and Emergency Profile Preview (`/account?view=preview`) are implemented for desktop and mobile on the Phase 1 module only; rules and `emergency-data.js` are unchanged. Sharing and every field are off by default, with required consent, a Stop sharing confirmation and separate draft and published previews.
Local emulators with synthetic data: `visibility.spec.js` 11 passed; full suite 38 passed and 3 Pages tests skipped; Pages-mode suite 5 passed. Both builds and `git diff --check` passed. Independent review: first CHANGES REQUIRED, then APPROVED after fixes.
Open: writes that never settle keep controls locked until reload; Chronic conditions cannot be shared with "Other"; Medical Profile edits require manual republishing. The work is uncommitted on `feat/p2-visibility-preview`.

**2026-12-10 · Phase 2 design pass:** complete and independently APPROVED (after three review rounds; see [testing review log](09-Testing/README.md)). Still uncommitted on `feat/p2-visibility-preview`. Next: owner approval to commit and open a stacked PR into `feat/p1-emergency-contract`. Phase 3 not started.

**Merged to main · 2026-12-11:** the Phase 1 and Phase 2 entries above are superseded. PR #1, PR #2 and PR #3 were merged to `main` as merge commits `dc81bea`, `156e38a` and `b1f757c`, in dependency order, with owner approval. Each PR's head CI passed before merge (#1 run `48631631663`, #2 `48641661239`, #3 `48680977169`) with no conflicts. GitHub Pages preview redeployed via "Deploy MedLink preview" runs #8 (`dc81bea`), #9 (`156e38a`) and #10 (`b1f757c`). Live preview routes `/`, `/login`, `/register`, `/forgot-password`, `/account` and `/assessment` returned 200. A scan of deployed JS/CSS chunks found no private keys or tokens, one public Firebase web API key (public by design), and only the placeholder `you@example.com` with no real names. Phase 2 screens show the Pages-mode unavailable notice (no Firestore in the public preview). Firebase rules were NOT deployed and no production database was changed. PR #4 (orchestration tooling) stays open until the real Codex smoke test passes after the Codex usage limit resets (2026-12-12 22:50 local). Phase 3 not started.

**Phase 3 Emergency Medical ID · 2026-12-11:** implemented, uncommitted on `feat/p3-emergency-medical-id`; PR to follow. Public route `/e/#<token>` (token only in the URL fragment), lazily loaded `frontend/src/medical-id.jsx`, `medical-id.css` and `medical-id-text.js` (EN/AR chrome), entry route in `frontend/src/entry.js`. `.github/workflows/pages.yml` serves `/e/` and injects noindex and strict-origin referrer metas into that page only. Renders only fields returned by `readEmergencyProfile` (Phase 1 contract unchanged): allergies first with severity (all shown, Severe to Mild), blood type, conditions, medications, responder note, one `tel:` button per shared contact (E.164), name only when shared, last-updated date. States: loading, loaded, one generic unavailable message (invalid, unknown, revoked or withdrawn), network error with Retry, and Pages-preview unavailable (no Firestore call). Arabic RTL via language switch keeps the token; fixed values are translated, patient text is not.
Local emulators, synthetic data: `medical-id.spec.js` 24 passed (1 Pages-mode test skipped in the emulator run, passed in a Pages build); full suite 66 passed, 4 skipped; both builds OK; local render about 0.15 s (NFR-01 target 2 s). Independent review by Sub-Brain 04 (Opus): CHANGES REQUIRED (1 Medium: language button accessible name; Lows: untranslated Unknown, placeholder size, aria-busy, test gaps, desktop spacing), all fixed. Final Sub-Brain 04 (Opus) verdict: APPROVED.
Open: (a) the route still bundles Firebase Auth and Storage through `emergency-data.js` to `patient-data.js` (about 194 KB gzipped), and `getAuth` runs on the anonymous page, so a signed-in browser sends its own credentials with the read; splitting needs a contract-module change in a later phase. (b) NFR-01 on real networks and NFR-06 on real iOS Safari and Android Chrome devices are untested. (c) Arabic wording needs native-speaker review.
Next: owner review of the Phase 3 PR. Phase 4 (NFC management) needs owner approval. PR #4 stays open until the real Codex test passes after 2026-12-12 22:50.

## Phase 4 NFC Management and Integration · 2026-12-11

Owner approved Phase 4 today. Implemented on `feat/p4-nfc-management` from `main` `cd2caa6`, uncommitted at the time of this entry. The NFC & Emergency screen (`frontend/src/nfc-screen.jsx`, `nfc-screen.css`) uses the pure module `frontend/src/nfc.js` for the emergency URL, https writability check, NDEF URI and Type 2 TLV encoding, and NTAG213/215/216 capacity. It supports Replace lost card (`rotateEmergencyToken`) and Stop sharing (`withdrawEmergencyConsent`). The link is masked by default. A QR fallback (`qrcode-generator` 2.0.4, ECC M) is hidden behind "Show QR code" and approved by the owner. Android Chrome has Web NFC write and "Scan to verify" (Link matches / Old or different link / could not read). iPhone and desktop follow NFC Tools steps. No outcome is claimed before server acknowledgement.

- **Verified (simulated only):** full Playwright suite 83 passed, 4 skipped (Pages-QA only), 0 failed; `nfc.spec.js` 18 tests with simulated Web NFC; `npm run build` and Pages build OK. LAN staging journey in Chrome device emulation (not real Safari): blood-type-only sharing, allergies on the same URL, QR decodes to the same URL, replacement, stop sharing, no token in console.
- **Not verified:** physical NFC writing and scanning (0 real hardware tests; owner has no card, so PENDING HARDWARE VERIFICATION). Real iOS Safari and Android devices (NFR-06). Pages NFC preview state not opened in a browser. Three `pages-preview.spec` tests fail identically on the Phase 3 baseline (not a regression).
- **Review:** Sub-Brain 04 (Opus) CHANGES REQUIRED (4 Medium, Lows); all fixed; re-review APPROVED.
- **Owner decisions:** QR fallback approved (supersedes the PRD "QR out of scope" line); hosted staging and external Firebase need approval and were not done. Local LAN staging (`scripts/staging-lan.sh`, `frontend/vite.staging.config.js`) is reachable by anyone on the same Wi-Fi, so use trusted networks and synthetic data only. Details: [decisions](10-Decisions/README.md).
- **Frozen:** Phase 1 contract and Phase 3 medical-id files unchanged. Dependencies added: `qrcode-generator`, `jsqr` (dev).
- **Open:** physical checklist; HTTPS deployment for card writing (approval); dev-only write allowance in DEV builds; Firebase Auth and Storage still bundled on `/e`; Arabic review; no automated test for the post-failed-reread state.
- **Next:** owner review of the Phase 4 PR (no merge without approval); physical card checklist when a card is available. Phase 5 needs approval. Guides: [STAGING-AND-CARD-GUIDE](08-NFC/STAGING-AND-CARD-GUIDE.md), [PHYSICAL-CARD-TEST-CHECKLIST](08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md).

## Product quality · 2026-12-11

- **Branch:** `feat/product-quality`, from `main` `d5b2aee`.
- **Audit:** 0 P0, 5 P1, 8 P2 and 11 P3 findings. All P1 and P2 findings are fixed, plus selected P3. See [PRODUCT-AUDIT-2026-12-11](09-Testing/PRODUCT-AUDIT-2026-12-11.md).
- **Blood Type & Conditions:** rebuilt. Not recorded, None known and explicit Unknown are now distinct across the dashboard, the profile and Manage Visibility.
- **Tests:** 93 passed, 4 skipped, 0 failed. Default and Pages builds pass. The Phase 1 contract, rules and responder files are unchanged.
- **Review:** Sub-Brain 04 (Opus) returned CHANGES REQUIRED (4 Medium), then APPROVED after fixes.
- **Open:** medication catalog decisions D1 and D2; the [backlog](10-Decisions/BACKLOG.md); physical NFC; Arabic in the patient app.

## Medication catalog · 2026-12-12

- **Branch:** `feat/medication-catalog`.
- **Built:** a local RxNorm + Wikidata catalog and an accessible medication combobox in onboarding and Medical Profile editing.
- **Behaviour:** the patient confirms every selection; "use as typed" is always available; dose and schedule are always typed by the patient; duplicates are warned about, not blocked.
- **Privacy:** the catalog link (rxcui) stays in the private profile and is never published.
- **Tests:** 119 passed, 4 skipped, 0 failed. Review: CHANGES REQUIRED (1 High: brand look-alikes; 2 Medium), then APPROVED.
- **Open:** Egyptian brand names (D1); OCR medication extraction (BL-02); missing INN pairs such as adrenaline/epinephrine.

## Visibility motion (Concept A) · 2026-12-12

- **Branch:** `feat/visibility-motion`. The owner chose "You decide what's shared".
- **What moves:** on Manage Visibility, enabled fields move into a live emergency card that uses the existing `describeField` preview data.
- **States:** "Ready to share · Emergency link on" appears only after a confirmed, server-read save; "Switched off — your link shows nothing" only after a confirmed stop. When the published copy can't be read, the card says so.
- **Stability:** fixed-size Save button.
- **Reduced motion:** instant.
- **RTL:** logical CSS and `<bdi>` values.
- **Responder page:** unchanged and instant.
- **Unchanged:** sharing, consent and publish logic, rules and the emergency contract.
- **Tests:** 128 passed, 4 skipped, 0 failed.
- **Review:** Sub-Brain 04 (Opus) returned CHANGES REQUIRED (1 Medium: the card claimed the published version was live when it couldn't be read), then APPROVED.
- **Demo videos:** recorded from the synthetic demo tab only (CDP screencast frames assembled with AVFoundation; no downloads). Kept locally in `.data/demo-videos/`, not committed.

## Desktop sidebar polish · 2026-12-12

- **Cause of the colour shift:** the sidebar stretched to the page height and its gradient spanned that height, with static translucent waves pinned to its bottom. Page length or scroll therefore moved the waves and changed the colour behind them.
- **Sidebar:** now sticky at the viewport height (100dvh), with an opaque base reaching the bottom edge.
- **Waves:** two seamless inline-SVG loops (31 s and 22 s, opposite directions) behind the nav; they stop under reduced motion.
- **Active indicator:** glides between items. It re-measures on resize, has a CSS fallback and a forced-colors outline.
- **Hover lift removed** on desktop nav items and Manage Visibility buttons, so they no longer shift by 1 px.
- **Tests:** 133 passed, 4 skipped, 0 failed. Review: CHANGES REQUIRED (Medium: no active indicator after a mobile-to-desktop resize), then APPROVED.
- **Clips:** before and after videos at 1440×900 and 1280×680, kept locally in `.data/demo-videos/`.

## Demo and 360° turntable · 2026-12-13

- **Branch and PR:** `feat/design-motion-pass` in `.worktrees/design`, uncommitted. PR #16 now also contains the items below.
- **Owner constraint (zero budget through the presentation):** staging `medlink-staging-a90e4b` stays on Spark. No Blaze, billing, payment, billable services or paid tools/assets. HTTPS staging is a UI preview only (no Storage bucket, no Flask). The complete demo is local emulators plus Flask: [DEMO](DEMO.md) and `scripts/demo.sh`.
- **360° Home turntable:** 48 owner-approved WebP frames adapted from BodyParts3D (© DBCLS, CC BY 4.0). Attribution is in `frontend/THIRD-PARTY-NOTICES.md` and the Landing footer. The OBJ/MTL sources stay outside the repo in the owner's Codex package. The earlier procedural mannequin was superseded and removed at the owner's request. Frame weight was reduced to about 2 MB, with a Save-Data and narrow-screen release.
- **Mobile shell:** simulated iPhone status bars and phone shell removed; safe-area insets, web app manifest and Home Screen icons added.
- **Demo tooling:** `scripts/demo.sh` (`--lan` for same-Wi-Fi devices); seed `scripts/demo/seed.mjs` (requires `MEDLINK_DEMO_WIPE=1`); automated rehearsal `scripts/demo/rehearse.mjs` (`OFFLINE=1` blocks external requests).
- **Tests (development laptop only, 2026-12-13):** full Playwright suite 194 passed, 1 failed, 4 skipped. The failure is `demo.spec.js:363` (image/scanned-PDF OCR); it passes 3 of 3 alone and downloads tesseract data from a CDN. An earlier same-day run before the asset swap was 195 passed, 0 failed, 4 skipped.
- **Rehearsal:** 11 of 11 passed locally and on the LAN address with external requests blocked. Covered: sign-in; Home "Ready to share"; 360° turn and drag across the wrap; assessment via Flask (HTTP 200); report save, refresh and reopen; PDF denied to a second account and when signed out (403); photo add, failed replacement keeps the old photo, replace and persist after sign-in; signed-out emergency link shows shared fields with no photo and no motion; old link unavailable after replacement and after stop sharing.
- **Flask direct:** 200 with valid JSON; 422 out of range; 400 missing field.
- **LAN plain HTTP** (insecure context, `crypto.randomUUID` undefined, separate Chrome session on the same laptop): PDF and photo uploads work.
- **Network limits:** the agent did not switch Wi-Fi off (it would cut its own connection). A brief real Wi-Fi drop showed the LAN address becomes unreachable, so offline presentations must use local mode. Internet is needed only for image and scanned-PDF OCR (tesseract.js fetches engine and `eng` data from a CDN; text-layer PDFs such as the demo sample work offline), first-time setup (npm ci, pip, emulator jars), and GitHub/staging.
- **Not verified:** real iPhone Safari and Home Screen standalone mode (no device access; no full Xcode for the Simulator), and a physical second device on the LAN. Owner checklist needed.
- **Review (Sub-Brain 04):** `5b339fd` APPROVED. Two Medium findings fixed in `87c8100` (LAN warning; frame weight). Review of `87c8100` pending.
- **Next:** owner phone checks; merge decision on PR #16; optional approval to vendor tesseract language data for fully offline OCR.

## Design and motion pass · 2026-12-12

- **Branch:** `feat/design-motion-pass` (worktree `.worktrees/design`). It equals `main` plus open PRs #12–#15 and the bug fixes below. Nothing is committed in this entry.
- **Owner decision:** "Not assessed yet" must be completely still. This reverses PR #12's once-per-visit entrance: the badge is static text with no dot.
- **Fixes:**
  - CTA label stays white on hover and press.
  - Single search focus outline.
  - Shared sidebar on AI Assessment.
  - Stable waves.
  - Compact Home and AI Assessment design.
  - Settings mobile tabs at 46 px.
  - LAN HTTP upload fix: `src/ids.js` `newId` falls back when `crypto.randomUUID` is unavailable.
- **Home sharing state:** "Ready to share" appears only with consent, a token and a live, current published copy. Otherwise the card shows "Sharing on".
- **Motion:** 20 effects in `frontend/src/ui/motion`. They are our own implementations inspired by React Bits and use only installed dependencies. Older React Bits-derived files are listed in `THIRD-PARTY-NOTICES.md`. The owner must confirm that the Commons Clause licence term is acceptable.
- **Tests:** full suite 181 passed, 0 failed, 4 skipped (Chrome and emulators). The implementer saw one intermittent failure at `demo.spec.js:363` (OCR) once; it passed 3 of 3 runs alone.
- **Review:** Sub-Brain 04 returned CHANGES REQUIRED once (Ready to share overclaim; RTL carousel), then APPROVED.
- **Recordings (local only, not in Git):** `.data/demo-videos/design-motion-pass-desktop.mp4` and `.data/demo-videos/design-motion-pass-mobile.mp4`.
- **Blocked or needs owner:**
  - (a) HTTPS staging Storage needs Blaze. The reports list (GET) and save (POST) both return 404 because the bucket is missing. Photos are affected the same way.
  - (b) HTTPS staging assessment: Firebase Hosting serves `index.html` for `POST /api/assessment` because no Flask backend is deployed. Flask was verified locally (200 for valid input, 422 out of range, 400 missing). Hosting options need approval; Cloud Run behind a Hosting rewrite requires Blaze.
  - (c) 360° character rotation needs a 3D model or a turntable of at least 24 frames in `public/design/anatomy-turntable/` for the AnatomyTurntable hook.
- **Next:** owner review of the preview; merge decision (this branch supersedes PRs #12–#15 if merged); staging billing decision.

## 2026-12-13 · Home and anatomy polish

Local follow-up on `feat/design-motion-pass` combines the assessment summary, adds explicit research confidence bands, switches the anatomy art to a continuously turning, surface-masked WebGL view sequence, and polishes navigation, search, profile controls and the signed-in Allergies editor. See the [session log](11-Session-Logs/2026-12-12_design-motion-pass.md) for benchmark results and limitations.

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

## Submission candidate · 2026-12-15

Branch `submission/candidate` (`.worktrees/submission`, uncommitted) carries the review remediation:
- a reproducible model bootstrap
- configurable test ports and a one-command CI-equivalent test stack
- contrast and Arabic fixes
- the approved audit hardening
- updated tests

The final gate ran from the extracted source package; results are in `~/Documents/MedLink-Submission-Package/TEST-EVIDENCE.md`. Nothing pushed, merged or deployed. Details: [session log](11-Session-Logs/2026-12-15_submission-candidate.md).

## 2026-12-18 — Submission candidate update

The approved interactive landing page is integrated with the bilingual emergency preview. This revision also includes assessment, report, workflow, account navigation and translation updates, with regression coverage in audit-highs.spec.js and pages-preview.spec.js. See the commit file list for all paths.

The frontend build and typecheck passed. The earlier landing and localization run passed 11 tests. The full suite was not repeated for this revision. The demo rehearsal script still needs updated anatomy selectors and six-input assessment steps. Verify a signed-out synthetic emergency link on HTTPS before writing a physical card. Deployment is separate.

## 18 December 2026 · Local audit

[Changes, test results and remaining risks](11-Session-Logs/2026-12-18_local-audit.md) · [PRD differences](2026-12-18_DRIFT_REPORT.md).
Existing submission workflows only. The next step is independent review of the local changes, followed by integrated release and physical NFC checks. Production approval is pending.

### Independent follow-up · 18 December 2026

[Review findings and final verification](11-Session-Logs/2026-12-18_independent-review.md). Local Chrome passed 293 main and 5 + 1 Pages cases, including all four mode-specific cases. Independent AI review complete for the changes described in the log. Physical-device validation and human release review remain open. Keep real patient use blocked.

[Random Forest and OCR follow-up](11-Session-Logs/2026-12-18_rf-ocr.md). The original 83.6% holdout and 75.62% cross-validation results refer to different protocols. No tested variant met 85%. Retain the research model pending independent validation. Two new synthetic OCR browser tests passed.
