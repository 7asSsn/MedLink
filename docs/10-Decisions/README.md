# Decisions and owner-selected changes

## Owner-selected local model experiment

The owner directed use of a Random Forest and the UCI Heart Disease data. The local implementation uses the four fields already collected by the assessment and is documented in the [AI service README](../../ai-service/README.md). This resolves which model/data to use for the research demo only. It does not approve clinical use, patient-specific accuracy claims, risk bands, or publication. The held-out performance is 73.8% (45/61), below the project’s 85% target.

| Topic | Proposal | Evidence needed |
|---|---|---|
| Codebase | Evaluate the separate Desktop React project for reuse before choosing the implementation root | Compare source, tests and final design |
| Public profile | Publish a minimal revocable projection | Rules proof for field withdrawal, unlistable reads and atomic rotation |
| Model interpretation | Keep the output a binary research label; do not add risk bands or clinical claims | Prospective external validation, subgroup error review, and an approved interpretation policy |
| OCR and storage | Evaluate browser versus service OCR and owner-scoped Storage | Synthetic extraction benchmark, limits and deletion rules |
| Report vs brief | Add private reports, OCR and field-level visibility as approved scope extensions | Update report architecture and requirements during reconciliation |
| Hosting | Select Railway or Render during deployment planning | Measured latency and operational requirements |

EGM bootstrap, brainstorm, draft, review, resolve, lite and drift-report are available. Figma connector and hallmark are available. No taste-skill appeared in the catalog. Use the approved design and responsive visual checks for that role. Independent EGM design review remains a later activity.
