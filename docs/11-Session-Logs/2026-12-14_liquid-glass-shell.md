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
