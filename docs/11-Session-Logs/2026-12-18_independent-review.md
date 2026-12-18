# Independent review and verification · 18 December 2026

Follow-up to [the initial local audit](2026-12-18_local-audit.md) on submission/candidate. All work is local. The extra reviews were separate AI code reviews. They do not provide human clinical or security sign-off.

## Findings and regression coverage

- **High** — Flattened OCR columns could silently keep the first of two conflicting readings. Splitting columns first could also turn a predicted or reference value into a measurement. Reproduced both failures. In frontend/src/report.js only a first anchored match may supply a value. Repeated matches later on that row can invalidate it. Tests in frontend/unit/report.test.mjs cover slash, semicolon, pipe, intervening fields, predicted values and reference labels. A second reviewer reran all six tests and independently verified the counterexamples. Mixed-field rows may still omit later values. Confirm entries manually.
- **Medium** — frontend/src/assessment.jsx previously echoed arbitrary JSON service errors. Only recognized validation text from 400 and 422 responses is now displayed. frontend/tests/audit-highs.spec.js waits for separate synthetic 400 and 500 responses and checks for diagnostic leakage.
- **Medium** — The initial full run observed a 3.28 px difference in the badge position. Its parent card could start moving after the baseline was taken. frontend/tests/assessment-badge.spec.js now waits for fonts, the asynchronous intersection and cleared parent animation styles. The first-render assertions and exact geometry comparison remain intact. All nine checks across three repetitions passed.
- **Documentation** — PRD.md, docs/PRD.md, GOALS.md and docs/10-Decisions/README.md now reflect approved model inputs and QR fallback. See [drift resolution](../2026-12-18_DRIFT_REPORT.md). No retraining, clinical claims or changes to the NFC mechanism.

## Evidence and limitations

- frontend/tests/demo.spec.js adds three synthetic English images with different fonts, contrasts and readings. All nine target readings matched. Resting pulse and LDL were distractors. The separate PNG and scanned PDF test uses the same three measurements in two formats. These are clean fixtures. No population-level accuracy estimate is warranted.
- frontend/tests/nfc.spec.js measures navigation until the blood type heading is visible in a new signed-out Chrome context. It also checks a hidden allergy is absent, replacement and revocation. This timing includes test automation overhead on loopback and excludes physical tap, hardware, deployment and mobile network latency.
- Backend unittest 11 passed. Node 9 passed, including six parser tests and three mocked private-storage tests. Shell argument checks, typecheck, standard and Pages builds passed. Bundle warnings remain. Offline npm audit reported zero findings in its available data. It cannot establish current advisory coverage.
- The release gates still include the 85% model target, representative OCR testing, actual devices, screen readers, trusted file verification, hosted integration and independent human release review. Only local emulators and synthetic scenarios were used for application tests.

## Final integrated run

The earlier run had 292 passes and one badge failure, with four mode-specific skips. After the fixes, the final Chrome run passed 293 in 4.6 minutes. All four mode-specific skips ran in the Pages suites (three preview and one medical ID). Pages passed five plus one including two repeated landing tests. All three final Playwright summaries recorded zero unexpected outcomes and zero flaky outcomes. The final local responder sample was 591 ms. The changed tracked implementation and test files matched the isolated copy byte for byte. No push or deployment.
