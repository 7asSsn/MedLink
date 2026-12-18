# Submission candidate · 18 December 2026

## PRD.md

* **[High] Intentional deviation**. The research classifier uses six confirmed inputs and a different evaluation.
  * Design: PRD.md:73 and :94–105 specify four inputs and report 45/61 (73.8%).
  * Code: ai-service/app.py:56–99, ai-service/evaluation.json:128–174 and frontend/src/assessment.jsx:41–50. Version 6f-v2 adds recorded sex and clinician-classified chest pain type. The committed holdout reports 51/61 (83.6%), below the 85% target.
  * Record: docs/07-AI-and-OCR/README.md:9–13 records the 15 December owner decision.
  * Priority: Following the old contract would cause rejected requests and inaccurate performance claims.
  * Proposed action: Design correction. Preserve the original baseline separately and reconcile the submission report with the six-input decision.
* **[Medium] Intentional deviation**. QR encodes the same bearer link as NFC.
  * Design: PRD.md:43 and GOALS.md:7 exclude QR.
  * Code: frontend/src/nfc-screen.jsx:51 and frontend/tests/nfc.spec.js:252.
  * Record: docs/10-Decisions/README.md:46 supersedes the old exclusion.
  * Priority: Treating the fallback as out of scope would omit an emergency-link disclosure path from reviews.
  * Proposed action: Design correction. Document that possession of either copy grants access to the same selected fields until revocation.

## Resolution in the local review

The line references above describe the pre-review candidate at 560d369. Both PRD copies, GOALS.md and the decision summary now reflect the existing owner decisions. The PRDs preserve the historical baseline and flag the reused holdout. The original scope, model artifact and emergency link behavior remain unchanged. Consolidating the two PRDs still requires an owner decision.
