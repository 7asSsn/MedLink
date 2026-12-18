# Decisions and owner-selected changes

## Owner-selected local model experiment

The owner directed use of a Random Forest and the UCI Heart Disease data. The local implementation uses four measurements and two recorded categories under the [15 December decision](../07-AI-and-OCR/README.md) and is documented in the [AI service README](../../ai-service/README.md). This resolves which model/data to use for the research demo only. It does not approve clinical use, patient-specific accuracy claims, risk bands, or publication. The reused holdout performance is 83.6% (51/61), below the project’s 85% target.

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
- NFC is primary. The approved QR fallback carries the same URL. The tag holds a revocable URL with a cryptographically secure 256-bit token and no medical data.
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

## Phase 4 NFC management decisions · 2026-12-11

1. **QR fallback approved.** Owner approved a QR code as a fallback to the NFC link. This supersedes the PRD out-of-scope item "QR" and the [NFC README](../08-NFC/README.md) line "there is no QR code" (2026-12-10 Phase 0 decision). The security model is unchanged: the QR encodes the same bearer URL, so anyone who sees the QR can open the profile. The UI warns about this and the QR stays hidden by default. Recorded in [PRD](../PRD.md) (out-of-scope line and NFC-01 note).
2. **Physical NFC pending hardware.** The owner has no physical NFC card. Physical writing and scanning are PENDING HARDWARE VERIFICATION. Phase 4 software was verified with emulators, simulated Web NFC and the emergency URL opened directly in phone-sized browsers. No physical tap result is claimed. Owner runs [PHYSICAL-CARD-TEST-CHECKLIST.md](../08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md) when a card is available; setup is in [STAGING-AND-CARD-GUIDE.md](../08-NFC/STAGING-AND-CARD-GUIDE.md).
3. **Hosted staging needs approval.** Hosted staging or external Firebase use is NOT approved and has not been done. Local LAN staging (`scripts/staging-lan.sh`, `frontend/vite.staging.config.js`) was added instead, with emulators behind a dev-only same-origin proxy. Anyone on the same Wi-Fi can reach staging data, so use trusted networks and synthetic data only.

## Product-quality decisions · 2026-12-11

1. **Definition of done** (owner): stored in AGENTS.md. A feature is complete only when it is correct, logically complete, polished, accessible, responsive, secure, appropriate for healthcare and independently reviewed.
2. **Custom conditions without a contract change:** the private profile stores `conditionsAnswer` and custom entries. They map to the existing emergency schema `{name:'Other', detail}` (1–60 characters, at most 7 conditions in total). No rules or schema change. They are published only through Manage Visibility.
3. **Medication catalog sources:** the two community Egyptian datasets are rejected (their provenance is unproven, and one has machine-transliterated Arabic names). The EDA site is not scraped. RxNorm Current Prescribable Content is the proposed base for generic names, with an international-name synonym layer. Pending owner decisions D1 and D2 in [MEDICATION-CATALOG](../03-Architecture/MEDICATION-CATALOG.md).

## ADR · Shared i18n core with English-text keys and per-area Arabic dictionaries · 2026-12-13

- **Status:** implemented on `feat/arabic-rtl` (`4145fa3`, `63fe62b`, `fbfb9b7`); not pushed or merged.
- **Context:** Arabic support was needed across all routes. The app had separate per-screen strings and no shared translation layer.
- **Decision:**
  - A shared core in `frontend/src/i18n/index.js` provides `t()`, `useT()`, `useLanguage()`, `setLanguage`/`toggleLanguage` and `formatNumber`/`formatDate`.
  - English text is the key. Each area has its own Arabic dictionary in `frontend/src/i18n/ar/`.
  - The language is stored in `medlink-language` (legacy `medlink-home-language` is migrated) and can be overridden with `?lang=ar|en`. The core sets `html lang` and `dir`.
  - Missing keys are collected in `window.__medlinkMissingArabic`.
- **Consequences:**
  - Stored values stay English canonical; an emulator read-back test proves this.
  - Drug names, units, blood types, contact details, URLs and "Random Forest" stay LTR and English.
  - `/e/` does not load the shared i18n module, to keep the responder page light.
  - Every new user-facing string must go through `t()` with an entry in the matching `ar/*.js` file.
  - Arabic wording of consent and medical text still needs native review.

## Medication catalog decisions · 2026-12-12

1. **D2 approved and implemented:** RxNorm Current Prescribable Content (2026-12-07, MD5 verified), with the NLM acknowledgement shown in the app.
2. **INN and Arabic names come from Wikidata (CC0):** P2275 WHO INN values matched by RxNorm CUI. Arabic Wikidata labels that are not WHO INN are shown as "Arabic name unverified". Aliases are excluded because they include brand names.
3. **D1 deferred:** no Egyptian brand names until a source with documented EDA permission exists. Community datasets and scraping remain rejected. The help text tells patients to type brand names as written.
4. **Search safety:** typo tolerance requires the same first letter and is limited to 1 edit for 4–8 characters and 2 from 9; fuzzy matches are labelled; nothing is auto-selected.
