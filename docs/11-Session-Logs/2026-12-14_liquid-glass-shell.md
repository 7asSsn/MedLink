# 2026-12-14: Liquid Glass shell, Home layout and dark theme

Branch `feat/top-nav-dark-theme` (worktree `.worktrees/top-nav`), based on `feat/assessment-card-reference` @ `6de8165`. Local only.

## Request and decisions

1. **First request.** The owner asked for a horizontal pill top navbar, an icon-only utility bar (AR/EN and dark mode), the anatomy centred with cards on both sides, and a full dark theme. The owner chose a full dark theme and building on top of the assessment card branch.
2. **Superseded the same day.** The owner then gave the **Liquid Glass brief**, which replaces the top navbar: "Execute the Liquid Glass brief … Supersede horizontal navbar, preserve pending work, verify rendered result locally."
   - Brief file: `~/Downloads/MedLink_Liquid_Glass_Codex_Pack (1)/MedLink_Liquid_Glass_Codex_Brief.md`, plus 9 references.
   - The owner chose to build it in this session rather than in the card side session.
3. **Preserving the top-navbar work.** That state was saved as a patch, never discarded: `.data/top-nav-snapshot/top-nav-wip-2026-12-14.patch` (gitignored).

## What was built

### Organic glass sidebar
- Built from the brief's geometry: logo lobe, neck, straight navigation section, neck, controls lobe.
- The path is generated at the real pixel size, so only the straight middle stretches (`src/ui/organic-shape.jsx`).
- Placement: left in English, right in Arabic. The horizontal top navigation was removed.
- Navigation:
  - five icon-only destinations, each with a single accessible name, a translated tooltip and `aria-current`
  - a gliding tinted active indicator
- Tools:
  - language switch above the lower neck
  - light/dark switch in the bottom lobe ("Dark mode" + `aria-pressed`)
- Escape dismisses tooltips.
- Phones keep the bottom tab bar, with the two tools in a compact row inside the bar.

### Organic search (Home header)
- One continuous capsule, neck and circular lobe, with the real input and ⌘K above the decorative layer.
- The focus indicator is the silhouette's own edge.
- The shape mirrors in RTL; the text does not.
- The header has no enclosing card.

### Home layout
- The existing anatomy viewer stands free (no card), centred between balanced columns: `1fr 1.2fr 1fr`.
- Start column:
  - AI Assessment (the card from `6de8165`, unchanged)
  - **Clinical measurements**
  - NFC emergency card
- End column:
  - profile completion
  - consolidated medical information (quick access)
  - reports
- Clinical measurements card:
  - shows the four values saved with the latest assessment, `latest.inputs`
  - values only: no ranges, labels or sparklines
  - shows an empty state when nothing is saved
- Tablet and phone: one column in reading order, with the model centred.

### Liquid glass material
- Translucent fill with `backdrop-filter`, a fine highlight and a soft shadow.
- An opaque fallback is used when `backdrop-filter` is unsupported.
- Forced-colours mode gets system-colour edges.

### Dark theme
- `src/theme.js`:
  - honours the saved choice, otherwise follows the system setting
  - loaded only by `main.jsx`, so the landing page and the public `/e/` view always stay light
- `vite-plugin-dark-theme.js`:
  - at build time, derives a `:where([data-theme="dark"])` copy of every colour declaration in the patient-app CSS
  - keeps hue, remaps lightness by property role, and adds no specificity
  - excludes `landing.css` and `medical-id.css`
- `src/theme-dark.css` holds the hand exceptions:
  - icon images
  - NFC accent tokens
  - the silhouette shadow
- No new dependencies.

## Deviations and owner items

- **Font.** MedLink uses IBM Plex Sans / IBM Plex Sans Arabic. The brief assumed Inter. The existing fonts are kept.
- **Anatomy asset.** It is the existing ferrofluid WebGL model, not smooth glass, and shows a red abdominal glow in front view.
  - The brief asks for this visual gap to be reported, not replaced without approval.
  - The glow is decorative and is not tied to patient data. The owner should decide whether it reads as pathology.
- **Organic search** is on Home only. Other screens keep their own toolbars.
- **First-paint flash.** A dark user can see a brief light flash before the app bundle loads. Profile Setup, login and signup have no theme switch; they follow the saved or system theme.
- **Pre-existing issues (not changed here):**
  - Assessment "Review values" CTA: white on a gradient from `#38aaff`, about 2.5:1 at the lightest stop. Tolerated by name in `liquid-glass.spec.js`.
  - Settings "My Account" tab text: 4.49:1 in light mode.
  - The Home notifications `<summary>` is 0×0 but still a tab stop, because its icon asset is missing.
  - The Medical Profile page title reads "undefined | MedLink".
- **Column heights.** The left column is longer than the right at 1440px. The column contents follow the brief's prescription.

## Verification (local emulators, synthetic data only)

### Environment
- The Firestore emulator crashed after about 20 hours (JVM out of threads, gRPC server shut down).
- With the owner's approval it was restarted from `.worktrees/design`. Its rules are unchanged.

### Test results
- **Full Playwright suite:** 247 passed, 0 failed, 4 skipped (the Pages-only skips).
- **`tests/liquid-glass.spec.js`:** 7/7. It covers:
  - no top navigation
  - organic shapes
  - model centred and columns balanced, in EN and AR
  - measurements bound to data, with an empty state
  - tooltip and accessible names
  - WCAG AA text contrast in dark and light on Home, Profile, NFC, Visibility, Assessment and login
  - theme persistence, and landing and `/e/` staying light
- **Mutation checks:**
  - Removing the NFC dark token override makes the dark contrast test fail (2.65).
  - Lightening a Home glass-card note makes the light test fail (2.04).

### Screenshots
- Covered: EN/AR, light/dark, at 1440, 1024, 768, 390 and 320.
- Location: `.data/top-nav/` and `.data/top-nav/glass/` (gitignored).
- No horizontal overflow and no page errors.

### Tests changed to match the new layout (intent kept)
- design-polish: one focus indicator; shared sidebar across screens; sidebar stays put
- sidebar: floating inset; hit tests for 7 controls; glide; single nav; theme and language behaviour
- i18n-home-pages: sidebar on the inline-start side; Settings language control scoped
- rtl-arrows: Settings language control scoped
- turntable-mobile-app: model never overlaps the heading; centred at desktop

### Independent review (Sub-Brain 04)
- First pass: CHANGES REQUIRED, with four Medium findings: forced colours, theme switch semantics, phone tools floating over content, and a contrast helper that skipped gradients. All four were fixed.
- Re-review verdict: **APPROVED**. Findings 1–4 and 11 were verified fixed in the browser, including forced-colours, 390px and 320px, and Escape on tooltips. No new Critical, High or Medium issues.
- Low leftover: the phone tab-bar items still carry an inert `data-tooltip` attribute. No tooltip renders there.

## Files

### New
- `frontend/src/ui/organic-shape.jsx`
- `frontend/src/app-shell.css`
- `frontend/src/home-layout.css`
- `frontend/src/theme.js`
- `frontend/src/theme-dark.css`
- `frontend/vite-plugin-dark-theme.js`
- `frontend/tests/liquid-glass.spec.js`
- `frontend/tests/helpers-contrast.js`

### Changed
- `frontend/src/dashboard.jsx`
- `frontend/src/dashboard.css`
- `frontend/src/main.jsx`
- `frontend/src/i18n/ar/home-pages.js`
- `frontend/vite.config.js`
- tests: design-polish, sidebar, i18n-home-pages, rtl-arrows, turntable-mobile-app

## Next
- Owner review of the rendered result, and the deviations listed above.
- Push and open a PR only on the owner's request. Merge order: PR #16 → PR #17 → assessment card → this branch.
- Codex's uncommitted SpotlightCard edits in `.worktrees/design` touch `dashboard.jsx`/`dashboard.css` and conflict with this branch. The owner decides which to keep.

## Follow-up changes after 5ea41ae (uncommitted)

Owner requests, relayed by voice via the card side session:

1. **Review values contrast (approved by the owner: "Yes, fix it").**
   - Change: `assessment.css` gradient `#1b6ff0 → #0f62d8 → #0752c4`. White text is now at least 4.59:1 on every stop; it was 2.5:1.
   - The known-issue exception was removed from `liquid-glass.spec.js`.
2. **Search centred** ("search bar … in center of top").
   - The Home header is a three-column grid with the search in the middle column. It mirrors safely in RTL, measured centred in EN and AR at 1440.
   - Tablet and phone keep the earlier layout.
3. **Glassier cards** ("cars be glassy").
   - Material: brief material `rgba(255,255,255,.35)` with `blur(24px) saturate(140%)`, a white hairline border, a top highlight, a faint inner reflection and a minimal shadow.
   - The inner panels and tiles became glass as well.
   - A soft coloured, fixed backdrop sits behind Home so the frosting reads.
   - Dark values are derived automatically. The opaque fallback is kept.
   - The "Medium model confidence" label was darkened to `#155f9f` to keep AA on the translucent glass.
4. **Model bigger and static** ("more bigger … static, don't round it").
   - `AnatomyFerrofluid` gained a `still` option, used on Home: the static artwork only, with no WebGL turntable and no pause control.
   - The centre column is wider (`1fr 1.5fr 1fr`) and the model area taller.
   - **Owner decision:** `turntable-mobile-app.spec.js` was updated. It now asserts a still model (static render, no canvas, no pause control, no movement over 2 s) instead of rotation and pause/resume.
5. **Test helper fix.** The contrast helper now treats each comma-separated background image as its own layer, which the multi-gradient backdrop needed. The mutation check still fails as expected (1.66:1).

### Verification
- Targeted specs: 37/37.
- Full suite: 244 passed, 2 failed, 4 skipped.
  - The two failures are the OCR tests `demo.spec.js:365` and `i18n-assessment-reports.spec.js:102`, which are timing-sensitive under 4 workers.
  - Both pass when rerun alone (2/2). They are not on a changed path.
- Screenshots: `.data/top-nav/glass-*-card-full2.png`, EN/AR, light/dark, at 1440/768/390.
- Not yet independently re-reviewed, not committed.

## Further owner requests (uncommitted)

### 6. Phones: language and dark mode moved to Settings
- Request: "remove language and dark mode from navbar … Put it in the settings".
- On ≤720px the bottom bar holds the five tabs only.
- Settings › Preferences keeps Language and gains **Appearance** (Light/Dark).
  - It uses the same saved theme as the sidebar switch, via `setTheme` in `theme.js`.
  - New Arabic strings were added.
- Desktop and tablet keep both switches in the sidebar.
- Verified at 390 (EN) and 320 (AR dark): Appearance applies and saves immediately; no overflow.

### 7. React Bits glass cards with subtle animation
- Request: "use it … use it in card".
- The owner approved downloading 4 files from DavidHDev/react-bits@main: GlassSurface.jsx (59 KB), GlassSurface.css, SpotlightCard.jsx and SpotlightCard.css.
- Disclosure: upstream `LICENSE.md` (about 1 KB) was also fetched, only to compare it. It is identical to the copy already in the repo, and that existing copy is the one used.
- The files are in `src/ui/liquid-glass/` with their source unchanged. A separate folder avoids clashing with Codex's uncommitted `ui/spotlight-card/`.
- MedLink wrapper: `glass-card.jsx`/`.css`.
- Glass Surface:
  - runs only in its SVG backdrop-filter refraction mode, with no colour split and gentle distortion
  - in Safari and Firefox it gets `refraction={false}`, so it is plain frosted and its page-mirroring renderer never runs
- Spotlight Card adds a soft pointer/focus light: no ambient loop, no press flare, hidden under reduced motion and in forced colours.
- Wrapped cards: AI Assessment, Clinical measurements, NFC emergency, Profile completion and Quick access.
- The landing and `/e/` bundles contain no glass or theme code (checked in the production build).
- `THIRD-PARTY-NOTICES.md` was updated.

### 8. Codex coordination
- Request: "talk to each other … work with me hand by hand".
- A note for Codex is at the top of `docs/HANDOFF.md` on this branch.
- This session has no orchestrator tools, so the note reaches Codex once this branch's HANDOFF is shared, or when the owner relays it.

### Verification
- Full suite: 245 passed, 1 failed, 4 skipped.
- The failure is `nfc.spec.js:271`, a page-load timeout under 4 workers. It passes when run alone.
- Not independently re-reviewed yet. Not committed.

## Owner-approved visual fixes and second review findings (uncommitted)

The owner approved these fixes (relayed by voice: "I'll give you a approve to fix it").

### Visual fixes
- **No red highlight on the model.**
  - The still artwork is rendered in a single neutral blue: `grayscale(1) sepia(1) hue-rotate(168deg) saturate(2.6)`.
  - Why: the brief says decorative illumination must not suggest patient pathology.
  - A test now guards it (`turntable-mobile-app.spec.js`).
- **Soft fade instead of a hard crop at the hips**, using a `mask-image` gradient.
- **Columns rebalanced.**
  - Emergency Sharing moved to the end column, after Quick access.
  - Start column: assessment + measurements. End column: profile completion, quick access, emergency sharing.
  - DOM order still equals reading order.

### Sub-Brain 04 findings (second review)
- **Medium, fixed:**
  - New phone spec in EN and AR: the tools are absent from the tab bar, and Settings › Preferences › Appearance switches and keeps the theme.
  - The header no longer overlaps with long names:
    - the name is capped at 180px with an ellipsis
    - below 1361px the header uses search-first plus account-at-the-end
    - checked at 1100/1300/1361/1440 in EN and AR with a long synthetic name: no overlap, no overflow
- **Low, fixed:**
  - `-webkit-backdrop-filter` added; the opaque fallback comes from `--glass-fill`.
  - A plain `content: attr(data-tooltip)` fallback was added before the alt-text form.
  - The unreachable pause-toggle styling on Home was removed.
- **Low, noted and not changed:**
  - The WebGL turntable code in `anatomy-ferrofluid.jsx` stays, so the owner can turn the motion back on (`still` is a prop).
  - A build-time check for the dark plugin's source-order assumption is not added; the contrast tests cover the output.

### Verification
- Full suite: **248 passed, 0 failed, 4 skipped**.
- `liquid-glass.spec.js`: 9/9.
- Re-shot at 1440 (EN light, AR dark), 1280 and 1100 (long name).

## Owner decision (2026-12-14): React Bits source in the public repository
- **Question.** "Keep the React Bits component source in your public GitHub repo?"
- **Owner answer.** "Yes, keep it" (relayed by the card side session).
- **Scope.** The decision covers the unchanged React Bits source copies used as part of the MedLink app:
  - `src/ui/liquid-glass/` (Glass Surface, Spotlight Card)
  - the landing `src/ui/shiny-text/` (Shiny Text, branch `feat/landing-react-bits`)
- **Licence handling.** Each folder keeps the upstream MIT + Commons Clause text verbatim, and `THIRD-PARTY-NOTICES.md` lists the files.
- **Reason.** The Commons Clause forbids selling or redistributing the components themselves. The owner accepts publishing them as part of the application.

## Re-review follow-up (uncommitted)
- **Focus ring (Medium a11y, fixed).**
  - Problem: the glass wrapper (`overflow: hidden`) clipped the focus outline of Profile Completion, a button that fills its card.
  - Fix: card-filling controls now draw an inset 3px ring, and the wrapper shows a soft focus halo.
  - New test: keyboard through every Home card control. It checks that order equals reading order, that every ring is visible and inside the wrapper, and that reduced motion hides the light.
  - Mutation check: without the fix, the test flags Profile Completion.
- **Test selector.** The Settings Preferences tab is now selected by role and name, not by index.
- **Concurrent writer (open).**
  - From 04:29 another writer, very likely Codex, is editing this worktree:
    - `assessment.jsx`: `MobileMetricReview`
    - `assessment.css`, `dashboard.css`, `i18n/ar/assessment-reports.js`
    - new files: `measurement-art.svg`, `.local/medlink-mobile/`
  - Its mobile review step makes `demo.spec.js:211` fail deterministically.
  - Those files were not touched. Nothing is committed until the owner decides how to separate that work.
