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

## Phase 0 decisions approved by the owner · 2026-12-10

- Public emergency profiles are separate from private patient records, with the proposed field allowlist. The full name is shared only with explicit consent.
- Named, strictly validated slots for allergies, conditions, medications and emergency contacts.
- NFC is the only distribution channel, with no QR code. The tag holds a revocable URL with a cryptographically secure 256-bit token and no medical data.
- Sharing and every optional field are disabled by default.
- Phase 1 branches from the verified PR #1 tip (`feat/p1-emergency-contract`).
- Firestore rules alone enforce the contract; no billing plan is assumed. The AI assessment is never part of the public projection.

## Open decisions · Phase 2

- Add an "Other condition" description field to onboarding, so Chronic conditions can be shared when "Other" is selected.
- Decide whether Medical Profile saves republish the emergency profile automatically. Republishing is manual now, and the screen shows an out-of-date notice.
- Add a reload or escape action (for example after about 60 seconds) for writes that never settle. Controls currently stay locked until the page reloads.

## Team structure and model routing · 2026-12-10

- Owner-approved policy: five Sub-Brain architecture and model-routing setup (see `CLAUDE.md`).
- Knowledge areas map onto existing docs folders; no duplicate documentation is created.
- Master Brain decision: while a write is unacknowledged, status checks never claim an outcome. Phase 1 module stays frozen this phase.

## Repository decisions · 2026-12-11

- Owner decided to keep the 21 Figma SVG exports (~65 MB, largest ~24 MB) as normal Git files, without Git LFS. They are under GitHub limits and not used by build/CI; avoid committing fresh full re-exports.
- Recommendation (pending owner action): make `docs/PRD.md` canonical, fold in the root PRD's confidence-interval (61.6–83.2%) and CV (62.4% vs LR 69.0%) figures, and replace root `PRD.md` with a pointer.
