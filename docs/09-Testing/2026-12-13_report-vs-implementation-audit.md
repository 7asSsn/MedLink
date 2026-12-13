# Report and slides vs implementation audit (2026-12-13)

Scope: owner's Oct 2026 report ("...System 3.docx") and Medlink.pptx, compared with `docs/STATUS.md`, `docs/HANDOFF.md`, `docs/PRD.md`, `docs/06-Firebase`, `docs/08-NFC`, `ai-service/README.md` and the design worktree. Read-only for the report. Items marked "unverified" were not confirmed in the repo. Authority order: owner-approved requirements first, then report, Figma, repo specs and implementation. Differences are recorded for owner decision, not auto-fixed.

## 1. Outdated or inaccurate claims

| # | Location | Claim | Actual | Evidence |
|---|---|---|---|---|
| 1 | Cover, slide 1, slide 13 | "December 2025" | Work and docs are dated Dec 2026. Check the submission term. | `docs/STATUS.md` |
| 2 | Report 3.2 NFR-08, 3.5 | "minimum classification accuracy of 85%" | Cleveland holdout is 73.8% (45/61), ROC AUC 0.794. 5-fold CV is 62.4%, below the Logistic Regression baseline (69.0%). The 85% target is missed. | `docs/STATUS.md`, `ai-service/evaluation.json` |
| 3 | Report 2.1.2, FR-04 | "trained on the Kaggle Heart Disease Dataset" | The model is trained on four UCI Cleveland measurements. Hungarian (58.1%) and VA (77.5%) are external checks. Confirm the Kaggle claim against `ai-service/README.md`. The 77% figure elsewhere is not comparable to 73.8%. | `ai-service/README.md` |
| 4 | Report 2.1.2, FR-04, slides 4 and 13 | "Low, Medium, or High" via probability thresholds | The API returns a binary research label plus an uncalibrated class score. It is not a personal probability or diagnosis. Inference is allowed only for Cleveland ranges (age 29-77, all four measured inputs). No Low/Medium/High mapping found in the AI service (unverified for the frontend). | `ai-service/README.md` line 28; `docs/STATUS.md` |
| 5 | Slide 4, slide 13 | "classifies patient risk in real time" | Inference is assessment-only and calls a loopback Flask service locally. It is not tied to the emergency profile. | `docs/STATUS.md` |
| 6 | Report 2.1.3, 3.4.3, 3.4.4 | Prediction stored in Firestore `riskLevel` and shown on the Emergency Profile Page | The public projection uses a hardcoded allowlist with default-off consent, so risk is not shown unless allowlisted. Check the allowlist. The emergency view does not show a risk score by default (unverified). | `docs/06-Firebase/README.md`, `firestore.rules` |
| 7 | Report 2.1.1, 3.4.4; slide 4 "UUID-based URL" | `nfcAccessId` and a UUID URL | Actual design is a 256-bit revocable token at `/e/<token>`, with a separate public projection, immutable ownership tombstones and read-time re-validation. | `docs/STATUS.md` (Phase 1), `docs/08-NFC/README.md` |
| 8 | Report 2.1.1 | Emergency page "retrieves from Firestore" with no login | Correct in principle, but the mechanism is a separate public projection gated by consent. | `docs/06-Firebase/README.md` |
| 9 | Report 3.3.1, Arabic summary | "Tailwind CSS" | `package.json` in the design worktree lists tailwindcss, but the stated verified stack is React 19, Vite and plain CSS. Confirm actual usage before keeping this claim (unverified). | `frontend/package.json` |
| 10 | Report 3.3.1, 2.1 | Firebase Hosting; Railway/Render for Flask | No production deployment. Preview is on GitHub Pages and a Spark staging project (UI preview only). Flask runs on loopback. | `docs/STATUS.md` |
| 11 | Slide 8; Table 2-1 | "Admin Analytics Dashboard", "administrative dashboard" | Not in the FR table of the report. No evidence of implementation in the status docs (unverified). Remove or mark as future work. | `docs/PRD.md` |
| 12 | Slide 8 | "Account creation with email verification" | Verified with a synthetic account. A real-mailbox journey is untested. | `docs/STATUS.md` |
| 13 | Slide 8; NFR-01 | "loads in <= 2 s" as a requirement | No measured load time found. | none |
| 14 | Slide 6 | "Per Kalra et al. (2019)" | Not in the report's reference list. | report References |
| 15 | Report 2.1.3.1 | Frontend stores the prediction after the POST | Verify against the current implementation. The code path is assessment-only (unverified). | `frontend/src/assessment.jsx` |
| 16 | Report 2.2.9 | Heading "OneTapID" but body text describes ICE Apps | Copy and paste error. | report 2.2.9 |
| 17 | Report 2.1 | "According to According to Soni (2020)" | The Soni (2020) citation is not in References. The NIST SP 800-145 text is spliced into the paragraph. | report 2.1 |

## 2. Claims with no evidence yet

- **NFC scan success on iOS Safari and Android Chrome (NFR-06).** Physical tag testing is not done. The runbook is in `docs/08-NFC/README.md`. Evidence gap: no recorded tag scans.
- **2 s load time and 99.5% availability (NFR-01, NFR-02).** No measurement and no production monitoring. Needs a Lighthouse or Playwright timing run against the staging preview.
- **Usability evaluation.** No trial data in the repo.
- **Load testing (NFR-04).** None found.
- **Security rules validated through access-control testing.** Evidence exists: 14 dedicated rules tests plus other suites on emulators, and CI run `48640529467` (27 E2E passed, 3 skipped, 5 Pages-mode passed). Later counts are in `docs/09-Testing/README.md`. Use the real numbers, and state emulators only.
- **Screenshots and video available:** `.data/demo-videos/medlink-presentation-desktop.mp4` and `-mobile.mp4`, `design-motion-pass-*.mp4`, `home-card-*.png`, `anatomy-turn-frames.png`, and `medlink-presentation-runbook.md`. The footage is of the local emulator app, not production.

## 3. Diagrams likely outdated

- **Architecture (Figs 2-1 to 2-4):** missing the Storage report library, the OCR step (tesseract.js in the browser), the emulator, Pages and staging environments, the public projection collection and the Manage Visibility flow. "Firebase Hosting" and the Railway/Render node are not realized.
- **ERD/data model (Fig 3-4):** only User and Medical Profile are shown. Actual model adds a consent record (version pinned to 1), a revocable token with tombstone, a public projection, owner-scoped report metadata and files, and the saved assessment. `nfcAccessId` and `emergencyProfileUrl` are replaced by token and URL. Check `firestore.rules` for exact collections.
- **Sequence (Fig 3-3):** the AI call happens in the assessment flow, not on profile save. Add token resolution, consent check, revocation and withdraw-first ordering.
- **Use case (Fig 3-1):** add manage visibility, publish or revoke the link, upload reports and OCR review. Remove the admin actor if it is not delivered.
- **Activity (Fig 3-2):** the "notifications on risk changes" branch (slide 11) has no implementation evidence (unverified).

## 4. Missing content (implemented but not described)

Emergency link revocation and rotation; consent and explicit field sharing (Manage Visibility, Emergency Profile Preview); the allowlisted public projection; owner-only Firestore and Storage rules; private report library with OCR (tesseract.js for images and scanned PDFs, plus the PDF text layer); synthetic-data and emulator-only policy; Playwright e2e (~194 tests) and CI build-and-e2e; the NFC management screen; the responsive mobile web app (PWA status unverified, so do not claim installability); bilingual landing with Arabic RTL (full Arabic in progress, so state the limit); motion, accessibility and reduced-motion handling (forced-colors fallback, reduced-motion checks); Zod validation and E.164 contact handling; the Elephant-Goldfish drift process and the ADRs in `docs/10-Decisions`.

## 5. Submission gaps checklist

- [ ] References: the in-text citations Soni 2020, Richardson 2018, Linthicum 2017, Kalra 2019, WHO 2023, Sha and Rahamathulla 2020 and Shah 2020 are missing from the list or malformed. The list contains stray fragments (BAHGA, ALAM). Fix all of them.
- [ ] List of Figures and Tables: page numbers conflict with the TOC (Chapter 3 shows page 19 after Chapter 2 on page 25). The listed figures do not match the diagrams. Regenerate the TOC.
- [ ] Chapter 4 (design and implementation), the testing results chapter and the conclusion and future work chapter are referenced ("presented in Chapter 4") but absent. Testing is plan-only.
- [ ] Limitations section: AI accuracy below target, no physical NFC test, no production deployment, synthetic data only, full Arabic incomplete.
- [ ] Ethics, privacy and consent: describe the implemented consent and revocation, and add the research-use and not-diagnosis wording.
- [ ] AI methodology honesty: dataset, features, split, 73.8% with its interval, the CV and baseline result, external datasets, and an explicit statement that 77% is a different metric. Reconcile the 85% target.
- [ ] Licences and attributions: BodyParts3D CC BY 4.0, React Bits and Aceternity UI adapted effects, Cairo and IBM Plex fonts, Figma assets. I did not find these in the docs searched (unverified).
- [ ] The duplicate 3.3.2 heading and the duplicate 2.2.8 heading; fix the 1.5 title versus its TOC entry; "Section 3.5" has no heading in the body.
- [ ] Slide deck: Gantt, use-case and ERD slides are image-only. Replace them with current diagrams. Add real screenshots.

## 6. Prioritized fix list

**P0 (accuracy and integrity)**
1. Replace the 85% claim and any "real-time risk" wording with the measured 73.8% (45/61), CV 62.4% and the baseline. Reframe NFR-08 as a missed target, or amend it with owner approval.
2. Remove or mark as future work: the admin dashboard, Firebase Hosting, Railway/Render, and the UUID and `nfcAccessId` design (slides 4, 8 and 13; Table 2-1).
3. Do not claim NFC compatibility, 2 s load, 99.5% availability or usability results until they are measured.
4. Fix the citations and references.
5. Correct the year or date on the cover and slides.

**P1**
6. Redraw the ERD, sequence, architecture and use-case diagrams from the current model.
7. Add the implementation and testing chapter with real counts (Playwright, rules tests, CI run IDs), noting emulators and synthetic data.
8. Add sections on consent, revocation and security rules, plus limitations and ethics.
9. Add real screenshots from `.data/demo-videos`.

**P2**
10. Add the licence and attribution page, OCR and motion/accessibility sections, and the Arabic status.
11. Fix the TOC, figure numbering and duplicate headings, and the 2.2.9 paste error.
12. Confirm the Tailwind claim against the code.
