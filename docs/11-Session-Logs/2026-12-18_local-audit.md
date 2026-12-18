# MedLink local audit · 18 December 2026

Submission candidate at 560d369 with local changes. No commit, push, deployment, migration or billing operation. Release blocked. The scope was existing workflows, with synthetic fixtures, demo-medlink Auth, Firestore and Storage emulators and local Flask. An existing Vite process held the original checkout lock. Tests ran in isolated copies on separate ports.

## Reproduced findings and changes

|Severity|Before|After and evidence|
|---|---|---|
|High|An empty successful JSON response rendered a disease-absent pattern because a missing field was treated as false.|The UI checks model version, binary output, score and displayed evaluation fields before showing or saving. Six invalid response cases exercised.|
|High|JSON decoding silently chose the last of duplicate measurements or category codes.|Flask returns 400 before inference. All six duplicate-key cases failed before the change and pass now.|
|High|Adjacent repeated labels in flattened report rows selected the first value.|Four repeated-label fixtures now demand manual review for conflicting values. This does not resolve arbitrary multi-column tables.|
|Medium|The LAN phone fallback hid the email reset form on a direct emulator test origin.|Only proxy mode uses phone guidance. The synthetic mailbox reset journey failed before and passed after. Direct password replacement remains loopback-only.|
|Medium|A failed OCR worker displayed raw diagnostic text.|The dialog shows translated recovery guidance for unexpected exceptions. A forced worker failure verifies blank values and manual entry.|
|Medium|The launch script interpolated filters into shell commands. A grep alternation failed with status 127.|Bash preserves positional arguments in a private temporary runner. Empty and multi-word filters tested, including an eight-case emulator run.|
|Low|Build warnings on chunk size and module directives.|Still open. OCR core and PDF worker assets are approximately 3.9 MB and 1.27 MB before transfer compression. Measure cold loads on target phones.|

## Evidence

- Initial focused Chrome run had 31 passes and one reset failure. After reset, input and parsing changes, the broad run had 289 passes and four existing mode skips. Pages runs passed 5 and 1, covering those mode-specific tests. No unexpected or flaky results in these three JSON summaries.
- Later focused runs on changed paths passed 20 after the result guard, then 8 after OCR error handling and argument forwarding. These overlap. The entire suite was not rerun after the last fixes.
- Node report tests 4 passed. Local mocked file handler tests 3 passed. Flask unittest 11 passed. Bash argument regression, TypeScript, production build and diff whitespace checks passed.
- Covered ownership and verified identity, report and avatar access, consent projection, disallowed reads and listings, token rotation and revocation, simulated NFC write/read failures, mobile layouts, Arabic RTL, keyboard navigation and motion. No rule changes. These tests do not establish a full accessibility or privacy certification.
- Synthetic PNG and scanned PDF each matched pressure 132, total cholesterol 210 and exercise peak 154 with age blank. These are two renderings of a single clear fixture. No population accuracy claim.
- Model input order and output were checked against the loaded artifact using synthetic data. Committed evaluation matches runtime metadata. Confusion counts TP 23, TN 28, FP 5, FN 5 yield 51/61 (83.6%). Reported AUC 0.913 and training CV 75.6% were not recomputed from patient records. The model misses 85%. See [requirements drift](../2026-12-18_DRIFT_REPORT.md).

## Files and remaining gates

- ai-service/app.py and ai-service/tests/test_app_hardening.py
- frontend/src/assessment-confidence.js, assessment.jsx, report.js, auth.js and main.jsx
- frontend/tests/audit-highs.spec.js, frontend/tests/demo.spec.js and frontend/unit/report.test.mjs
- scripts/test-stack.sh and scripts/test-stack-args.test.sh
- This log, docs/2026-12-18_DRIFT_REPORT.md, docs/STATUS.md and docs/HANDOFF.md

Next task is independent review and a final integrated release run. Require synthetic device checks with a real NTAG215 on Android and iOS, emergency latency measurement, real screen-reader review, representative OCR testing, and separate approval for hosted verification. Firebase rules check upload size and MIME metadata. Client signature checks alone cannot establish file safety. Hosted storage was mocked only. Keep the model research-only and exclude real medical data.
