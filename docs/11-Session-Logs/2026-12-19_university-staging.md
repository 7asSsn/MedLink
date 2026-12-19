# University staging review

The clean PR #18 head 983e0f7 was the latest submission checkout. Preserved it on release/university-staging-983e0f7. No resets, merges, paid services, rule changes online, production access or Pages deployments.

## Evidence

- Firebase CLI and read-only project metadata confirmed the staging web app, email sign-in, eur3 Firestore and active Firestore rules matching the repository. Billing off. Storage and Run APIs disabled. The existing HTTPS landing page rendered English and Arabic at 390 px. Health returned HTML instead of JSON.
- ai-service/Dockerfile, .dockerignore, .gcloudignore, release.py and tests/test_release.py pin the artifact and both reports before loading. Local Gunicorn on loopback with just the release files returned the expected hash and JSON, valid assessment 200 and missing inputs 400. Fifteen Python tests passed. Docker daemon and gcloud unavailable. No image or cloud runtime verification.
- scripts/build-university.mjs built against staging client settings in a fresh output folder. Typecheck and six report tests passed. .github/workflows/university-checks.yml runs limited branch checks without credentials or datasets.
- frontend/src/delete-demo.js, patient-pages.jsx, i18n/ar/home-pages.js and storage.rules implement synthetic account cleanup. Profile photo listing originally failed. Permit only the verified owner to list their folder. frontend/tests/emergency.spec.js and profile-editors.spec.js exercise confirmation, reauthentication, another user, denied listing, link retirement, interrupted cleanup and retry. An initial REST test used the wrong emulator path and the failure injection missed subpaths. Corrected both and proved the denial before retry.
- docs/DEMO.md, DEMO-SCRIPT.md, DEPLOYMENT.md, STATUS.md and HANDOFF.md cover the six fields, release steps and remaining risks.

The isolated test-stack run passed 86 targeted browser tests across emergency, demo, NFC, bilingual auth and emergency pages, assessment reports, OCR, profile editing, rules and photos. Synthetic OCR had 24 exact readings, zero misses and no false positives among 24 exclusions. An existing Vite process stayed untouched.

## Next

Obtain billing and cost approval for medlink-staging-a90e4b. Follow the staging runbook and verify two synthetic accounts on HTTPS before writing a card. Physical NFC, hosted acceptance, retention and simultaneous writes remain open. No real patient use.
