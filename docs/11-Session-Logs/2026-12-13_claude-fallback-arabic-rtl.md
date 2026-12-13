# Claude fallback · Arabic and RTL localisation · 2026-12-13

- **Context:** Codex quota exhausted until about 20:00 Cairo time, so Claude continued the work. Codex was verified idle (last edit 15:57).
- **Branch:** `feat/arabic-rtl` (worktree `.worktrees/design`). Nothing pushed, nothing merged. PR #16 branch `feat/design-motion-pass` untouched at `4815ecb` (CI green).
- **Checkpoint:** commit `7db4d64` on `feat/arabic-rtl` preserves all uncommitted Codex and Claude work: WebGL AnatomyFerrofluid and anatomy-surface assets, owner-approved High/Medium/Low confidence bands, Home Arabic start, allergies manager, Claude's Home disclaimer restore, card pointer-events fix and regression test updates. Backup branch: `checkpoint/codex-wip-2026-12-13`.
- **Commits on `feat/arabic-rtl`:**
  - `4145fa3` shared i18n core: `frontend/src/i18n/index.js` (`t()`, `useT()`, `useLanguage()`, `setLanguage`/`toggleLanguage`, `formatNumber`/`formatDate`). English text is the key. Storage key `medlink-language` (migrates legacy `medlink-home-language`); `?lang=ar|en` override; sets `html lang` and `dir`; missing keys collected in `window.__medlinkMissingArabic`. Per-area dictionaries in `frontend/src/i18n/ar/`: `common`, `auth-landing`, `profile-setup`, `home-pages`, `assessment-reports`, `emergency-public` (908+ keys).
  - `63fe62b` Arabic localisation and RTL across all routes: landing, login, register and forgot password (with language switch), setup and profile workflow including allergies manager and medications, Home dashboard with sidebar and mobile nav, Medical Profile summary, Settings with new language preference, AI Assessment, Medical Reports and OCR review, NFC and Emergency, Manage Visibility, Emergency Profile Preview, and the `/e/` responder page.
  - `fbfb9b7` review fixes (see review below).
- **Design rules applied:**
  - Stored values stay English canonical (proven by an emulator read-back test).
  - Drug names, units, blood types, phones, emails, URLs and "Random Forest" stay LTR and English.
  - Disclaimers keep the same strength in both languages.
  - The 73.8% figure is unchanged.
  - Logical CSS properties are used; anatomy is not mirrored.
  - `/e/` does not load the shared i18n module, so it stays light.
- **Intentional English changes:**
  - Auth pages gained a language switch.
  - The allergy edit grid collapses to one column at 900 px and below (was 720 px), fixing an 85 px overflow at 768 px in English.
- **Tests run (local emulators, Chrome):**
  - Full Playwright suite: 222 passed, 0 failed, 4 skipped.
  - New specs: `i18n-auth-landing`, `i18n-profile-setup`, `i18n-home-pages`, `i18n-emergency-public`, `i18n-assessment-reports`, `i18n-dictionaries`.
  - Production build passed.
  - Widths checked: 390, 768 and 1440 px (overflow tests), plus manual 768 px checks of Home and Assessment.
  - Not checked in Arabic: 320 and 1024 px, reduced motion, keyboard-only navigation.
- **Screenshots:** 51 Arabic screens in `.data/arabic-screens/` (gitignored, local only).
- **Independent review:** Sub-Brain 04 (Opus) on `7db4d64..63fe62b`: CHANGES REQUIRED, no Critical or High findings.
  - M1: wrong "None known" wording.
  - M2: conflicting keys.
  - M4: no stored-value test.
  - L1: stronger pattern wording.
  - All fixed in `fbfb9b7`. Re-verification requested; verdict pending.
- **Open issues:**
  - M3: `tests/landing.spec.js:86` asserts register is `lang=en` after choosing Arabic. Browser behaviour is `ar`/`rtl`, and the assertion passes only through a race. The workstream edit was refused by the permission system, so the owner must decide.
  - L3: mixed Arabic-Indic and Western digits on some screens.
  - L4: Arabic plural agreement for counts of 11 or more.
  - L5: English design changes (auth language switch, allergy grid breakpoint) need recording with before and after screenshots.
  - L6: a long LTR email is clipped at the start in Arabic Settings.
  - L7: Arabic names typed under "Other" are not detected as duplicates of listed conditions.
  - Native-Arabic review of consent and medical wording is recommended.
  - Codex review leftovers still open:
    - the pause button lacks `:focus-visible`;
    - no Save-Data or narrow-screen gating for the WebGL anatomy;
    - `THIRD-PARTY-NOTICES` needs the new anatomy art source and BodyParts3D credit cleanup;
    - dead anatomy-turntable frames and `AnatomyTurntable`;
    - the allergies manager has Arabic coverage but limited English tests.
- **Report audit (not changed in this session):** `docs/09-Testing/2026-12-13_report-vs-implementation-audit.md` (reported as existing in the main checkout; not present in this worktree). P0 items: the 85% accuracy claim against measured 73.8%; Low/Medium/High risk stored and shown on the emergency page is not implemented; Kaggle versus UCI Cleveland dataset; `nfcAccessId`/UUID versus the revocable token `/e/<token>`; admin dashboard and Firebase Hosting, Railway and Render not built; unmeasured NFC, 2 s and 99.5% claims; wrong citations and dates (December 2025).
- **Changed in this session (docs only):** `docs/STATUS.md`, `docs/HANDOFF.md`, `docs/10-Decisions/README.md`, `docs/09-Testing/README.md`, this log. No code changed. No commit.
- **Next:** see the [handoff](../HANDOFF.md), section "Next for Codex (from 20:00)".

## RTL directional icon audit (18:25–19:00 EET)

- **Method:** a rendered sweep in Playwright Chrome, read-only. It covered profile positions 0–15 plus `/`, `/login`, `/register`, `/assessment` and `/e/<invalid>`, in English and Arabic, at 390, 768 and 1440 px: 126 pages in total. For each directional glyph it composed transform, scale and rotate up the ancestor chain and compared the rendered direction with the glyph's role. Back and previous should point to the start edge; forward and next to the end edge; dropdowns stay vertical.
- **Wrong before the fix, all in Arabic:**
  - The Profile "Manage Visibility" row chevron pointed right.
  - The 4 Settings tab chevrons (768 and 1440 px) pointed right.
  - The Assessment "Review values" chevron was double-mirrored: `assessment.css` used `transform: scaleX(-1)` while `dashboard.css` also applied `scale: -1 1`, so it pointed right.
  - The desktop profile-setup Back button lost its arrow in Arabic, while English shows "← Back".
- **Already correct:**
  - back arrows in Settings, Manage Visibility, Preview and NFC
  - the mobile setup back chevron (rotated)
  - landing carousel previous and next, including keyboard
  - the circular ring
  - the hero CTA arrow
  - dropdown chevrons (not mirrored)
- **Fixes:**
  - `patient-pages.css`: `[dir="rtl"] :is(.profile-visibility button, .settings-tabs button) img:last-child { scale: -1 1; }`
  - `assessment.css`: the chevron rule now uses `scale: -1 1`, the same property as the shared rule, so the two cannot compound.
  - `workflow.jsx`: in Arabic the Back button shows `<span aria-hidden>→</span> رجوع`; its accessible name stays "رجوع". English is unchanged.
- **Verified:**
  - The sweep after the fix: 88 glyph renders, 0 wrong.
  - The new `tests/rtl-arrows.spec.js`: 4/4, including a live en→ar→en switch on Settings. It fails when the old double-flip rule is restored.
  - Full suite: 226 passed, 0 failed, 4 skipped.
  - Screenshots: `.data/arabic-screens/arrows-*.png` (gitignored).
- **Not covered:** breadcrumbs and pagination (none exist in the app), a real iPhone, and 320 px.
- **Review:** Sub-Brain 04 (Sonnet) APPROVED with two Low notes.
  - Low 1, an English assertion for the mobile setup back chevron, is fixed: the spec is now 5/5, and `i18n-profile-setup` still passes.
  - Low 2 is open for later: the English "← Back" accessible name includes the arrow, while the Arabic arrow is `aria-hidden`.
- **Follow-up (19:00–19:20 EET):**
  - Low 2 is fixed. The English setup Back arrow is now `aria-hidden` like the Arabic one: it still shows "← Back", and its accessible name is "Back". Four specs that clicked `'← Back'` now target `.workflow-controls` "Back", and `i18n-profile-setup` asserts the visible text is still "← Back". The 55 affected tests pass.
  - At 320 px the sweep covered 42 pages (positions 0–15 plus public routes, en/ar): 40 arrows, 0 wrong, and no horizontal overflow. Screenshots are in `.data/arabic-screens/arrows-*-320-ar.png`. The only defect seen is the known L6: a long email is clipped in Settings.
  - **Four skipped tests:** `pages-preview.spec.js` has three tests skipped at file level unless `MEDLINK_PAGES_QA_URL` points to a GitHub Pages-mode build. `medical-id.spec.js:356` is the Pages-preview check of the public page. All four are intentionally skipped against the dev server; they are not failures.
  - Full-suite reruns failed in 172 and 179 tests. Every failure is "We couldn't load your profile / Firestore is temporarily unavailable". The long-running demo Firestore emulator, up since 01:36, still answers REST but drops WebChannel Listen streams (empty reply). Public-only specs pass. Restarting the emulators needs the owner's OK because they belong to the demo stack.
  - The owner approved restarting the demo stack. `scripts/demo.sh` was stopped and rerun, and it reseeded synthetic data. Full suite on the final code: 227 passed, 0 failed, 4 skipped (the Pages-only tests above).
- **PR #17 CI, first run (`699237b`):** the main E2E suite passed: 227 passed, 4 skipped. The Pages-mode pass then failed with two regressions that only that pass catches:
  1. **Login focus order.** The Arabic work added an auth language switch as the first DOM child, so the first Tab no longer reached Email. The switch now comes after the card in DOM order. It is absolutely positioned, so it still shows in the top corner, and Email is the first stop again.
  2. **Dashboard search colours.** The Codex checkpoint `7db4d64` changed the search text and placeholder to `#123557` and `#526e89`, which breaks the shared field-token guard. Both are now back to `#013a67`. Codex's caret and selection colours are kept.

  Locally, `pages-preview` and `landing` pass in Pages mode. The full suite passes: 227 passed, 0 failed, 4 skipped. `medical-id.spec.js:356` (Pages mode, not run in CI) fails only on the Vite dev server, because it counts the `firebase_firestore.js` module file as a Firestore call. That is a pre-existing test-harness limit, unchanged since PR #16.
