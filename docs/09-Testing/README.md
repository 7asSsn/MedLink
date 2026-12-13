# Evidence plan

Use synthetic patients A and B and an anonymous responder. Exercise owner, cross-owner and anonymous reads/writes against Firestore and Storage emulators. Test stale revision, replacement races, retry after interrupted upload, removal of sharing and deletion. Record rule test IDs per requirement.

Unit-test schemas, projection and model transformations. Component-test loading, empty, success, validation and error states. E2E-test sign-in → resume setup → change visibility → tap → call → revoke. Compare rendered layouts against linked Figma frames on actual reference sizes and intermediate widths in both modes. Check keyboard order, focus, screen reader labels, contrast, touch targets and severity text.

For NFR-01 measure navigation start to complete visible required data, using recorded bandwidth/latency and device/browser on Wi-Fi and 4G. Run repeated cold and warm trials, retain raw timings and report median, p95 and failures against ≤2 s. Agree acceptance statistic and representative concurrent load before release. Use synthetic availability probes to evaluate 99.5% monthly. Record real-device tap results separately from browser tests. OCR and AI evaluation protocols are in the AI chapter.

## Review log

- **2026-12-10 · Phase 2 design and engineering reviews (Sub-Brain 04).** Round 1: CHANGES REQUIRED. High: a stalled Stop trapped the user in a modal. Medium: focus lost after Stop, misleading "Unsaved changes" badge, Off switch 1.65:1 contrast. Low: disabled tab. All fixed.
- Round 2 (Opus): CHANGES REQUIRED (Medium: Check status showed no result). Fixed.
- Round 3 (Opus): CHANGES REQUIRED (High: Firestore reads include this browser's pending writes, so Check status could falsely claim "link is off" or "saved"). Resolved by never claiming an outcome while a write is unacknowledged. Final verdict APPROVED, with one Low wording note applied.
- Evidence: `visibility.spec.js` 15 passed; full suite 42 passed, 3 skipped (Pages tests, run separately: 5 passed); stress run `emergency` and `visibility` with `--repeat-each=2`: 58 passed; builds pass.
- Known flake: one unexplained failure of `emergency.spec.js:199` during an implementer's overlapping full-suite runs. The error was not captured and it did not reproduce in 8/8 isolated repeats or the 58-test stress run. Reviewer judged it non-blocking; consider a dedicated test timeout.
- **2026-12-13 · Demo and turntable evidence (Sub-Brain 05 record; reviewer verdict pending for `87c8100`).** Commit `5b339fd` was APPROVED earlier; its two Medium findings were fixed in `87c8100`. Evidence on the development laptop only: full Playwright suite 194 passed, 1 failed (`demo.spec.js:363`, image/scanned-PDF OCR, CDN-dependent; passes 3/3 alone), 4 skipped; earlier same-day run before the asset swap 195/0/4. Rehearsal (`scripts/demo/rehearse.mjs`, `OFFLINE=1`) 11/11 locally and on LAN. Not verified: real iPhone Safari and Home Screen, physical second device.
- **2026-12-13 · Arabic/RTL review (Sub-Brain 04, Opus, `7db4d64..63fe62b`).** CHANGES REQUIRED, no Critical or High: M1 wrong "None known" wording, M2 conflicting keys, M4 no stored-value test, L1 stronger pattern wording. All fixed in `fbfb9b7`; re-verified on fbfb9b7: M1, M2, M4, L1 and the /e/ guard confirmed fixed; only M3 (landing.spec.js:86, owner decision) remains before APPROVED, verdict pending. Evidence: full Playwright suite 222 passed, 0 failed, 4 skipped; build passed. Open: M3 `tests/landing.spec.js:86` needs an owner decision; widths 320 and 1024 px, reduced motion and keyboard not checked in Arabic. See the [session log](../11-Session-Logs/2026-12-13_claude-fallback-arabic-rtl.md).

## Phase 4 NFC evidence · 2026-12-11

Simulated and physical evidence are reported separately. Only the simulated rows below were run.

**Simulated or emulator (run):**
- Full Playwright suite: 83 passed, 4 skipped (Pages-QA only), 0 failed. `nfc.spec.js` has 18 tests, all with simulated hardware (simulated Web NFC, emulators, synthetic data).
- QR decodes to the same URL (`jsqr` 1.4.0, dev dependency).
- `npm run build` and the Pages build passed.
- LAN staging journey (Chrome device emulation for Pixel 7 patient and iPhone 15 and Pixel 7 responders; not real Safari): blood-type-only sharing shows only blood type; allergies added appear on the same URL; replacement makes the old URL show "Emergency profile unavailable" while the new one works; stop sharing makes the URL unavailable; no token in console.
- Pages preview: medical-id Pages test passes. Three `pages-preview.spec` tests fail identically on the Phase 3 baseline because local setup needs an emulator-wired Pages build. Recorded as an environment issue, not as passing. The NFC Pages preview state was not opened in a browser.

**Physical (NOT run, pending hardware verification):**
- Writing and scanning a real NTAG213/215/216 card: 0 tests. Owner has no card yet. See [PHYSICAL-CARD-TEST-CHECKLIST.md](../08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md).
- Real iOS Safari and Android Chrome devices (NFR-06): not tested.
- HTTPS deployment for card writing: not done (approval required).

**Independent review (Sub-Brain 04, Opus):** round 1 CHANGES REQUIRED (4 Medium: scan not stopped after read; write and scan shared one abort controller; staging doc understated LAN exposure; QR shown while link masked; plus Lows). All fixed. Re-review: APPROVED (Low, non-blocking: no automated test for the failed re-read path after replace or stop; NFC Pages preview state to be opened in a browser before the next Pages deploy).

**Open:** the post-failed-reread state has no automated test; Arabic wording needs native review.
