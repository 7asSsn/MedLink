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
