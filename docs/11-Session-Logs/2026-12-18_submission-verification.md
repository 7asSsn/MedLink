# Submission verification, 18 December 2026

Started from clean submission/candidate a0d09e9d5ad87c1d881697bbc79c89b1490108fd. Used the draft PRD and recorded six-input decision. No clinical claims or manual sign-off.

- ai-service/app.py and ai-service/tests/test_app_hardening.py. A mismatched version previously reported ready. Startup now checks the fitted classifier, feature order, classes, parameters and evaluation. Health returned 200, a valid request 200, missing inputs 400 and invalid values 422.
- ai-service/bootstrap.py and ai-service/tests/test_bootstrap.py. Retraining left two different metric copies after floating-point rounding. Compare the full evaluation within 1e-12 and restore the prior bundle on substantive drift. Clean retraining and 14 Python tests passed.
- frontend/tests/nfc.spec.js. The signed-out journey now proves the AI endpoint is unreachable during the test. The selected blood type appeared in 1390 ms locally. Token replacement and revocation worked.
- .github/workflows/pages.yml. Branch builds omit hosted Firebase configuration. The local static build served the sample, Arabic login and the unavailable emergency state. GitHub Pages allows only main.
- docs/STATUS.md, docs/HANDOFF.md and this log record the scope and remaining checks.

## Requirement checks

Local clean frontend install, typecheck, both builds, production dependency audit and nine Node tests passed. No lint script. Use scripts/test-stack.sh with synthetic accounts and local emulators.

| Area | Evidence |
| --- | --- |
| AUTH, PROF, HOME, DOC, PRIV, SEC | demo, profile, rules-negative and visibility specs cover sign-in, owner writes, reload, second-user denial, document access and consent |
| EMR, NFC, PERF | emergency and nfc specs cover signed-out access, field restrictions, simulated card and offline AI. Local timing only |
| OCR | demo spec tests text PDF, scanned PDF, image and worker error. Synthetic OCR benchmark got 24 exact readings and no false positives on 24 exclusions |
| AI | Flask loaded medlink-random-forest-6f-v2, one 500-tree RandomForestClassifier. Recomputed holdout metrics matched exactly for local SHA-256 ec846f0d07e8b5761a65df11fabce986e2f688b5701778ba70184d2f0e491877. Reused holdout 51/61 (83.6%), training CV 75.62%. Below 85%. Confidence describes the model only |
| UX, SET | English and Arabic mobile and desktop specs, loading, empty, retry, preferences. Hosted deletion policy remains pending |
| REL, COMP | Uptime, hosted services and physical iPhone NFC unverified. Next use the physical card checklist with an approved isolated HTTPS emulator demo |

Playwright passed 295 main and 6 Pages executions. Four mode-specific skips in the main run ran under Pages. No browser failures.
