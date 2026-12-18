# MedLink Product Requirements Document

| Document field | Value |
|---|---|
| Product | MedLink Smart Emergency Medical Data Sharing System |
| Version | 1.0 |
| Date | 7 December 2026 |
| Status | Draft for product approval |
| Audience | Project owner, design, engineering, QA, and graduation evaluators |
| Product surface | Responsive patient web app and browser-based emergency profile |

## 1. Executive summary

MedLink helps a patient maintain a private medical profile and make a selected set of essential information available to a responder in an emergency. The patient can record allergies, medications, conditions and emergency contacts, keep supporting documents private, and preview what their emergency link would reveal. At full release, an NTAG215 card opens that link in a supported mobile browser. The responder can read the patient-approved fields and call an emergency contact without creating an account.

MedLink also provides a research assessment that accepts four measurements and two recorded categories. Patients may type the values or review candidates extracted from an uploaded report. The current scikit-learn Random Forest predicts a historical dataset label. Its per-entry class score is uncalibrated and separate from fixed cohort validation accuracy. Results are for the research demo; they are not a personal disease probability or diagnosis. Clinical interpretation and any responder-facing publication require a separate release decision.

The current local demo covers the main authenticated patient journey and model inference using synthetic data. Public emergency access, NFC hardware integration, cloud data provisioning and several settings features remain release dependencies.

## 2. Problem and opportunity

Emergency responders may need reliable information while the patient is unable to communicate. An ordinary medical record is often inaccessible at the scene or contains information irrelevant to the immediate task. Patients also need a way to update information after a change in medication, a newly recorded allergy, or a change in emergency contact.

MedLink provides one maintainable private record and a deliberately limited emergency view. The product must let the patient inspect the shared view before enabling access and withdraw access after losing or replacing a card.

## 3. Users and outcomes

| User | Job to be done | Success signal |
|---|---|---|
| Patient or profile owner | Set up, maintain, and control a private profile | A submitted update survives reload and the shared preview reflects the current choices |
| Bystander or emergency responder | Find relevant information quickly on a phone | A valid link displays the allowed fields without authentication and offers a usable call action |
| Project evaluator or QA tester | Reproduce product behavior with synthetic records | The demo can be launched from documented commands and tested against recorded acceptance criteria |

## 4. Scope and release boundaries

| Scope | Included |
|---|---|
| Local graduation demo | Account lifecycle under Firebase emulators, profile onboarding and edits, dashboard section search, private report upload and removal, OCR review, Random Forest inference, latest assessment save/remove |
| Hosted patient pilot | Real email verification and password recovery, hosted Firestore and Storage, verified privacy rules, settings, accessibility and approved visual parity |
| Emergency release | Explicit visibility controls, owner preview, revocable public emergency link, contact action and physical NFC verification |
| Research extension | Evaluation of the six-input assessment, improved evidence across sites, approved interpretation rules and potential sharing policy |

Out of scope are native patient or responder apps, offline emergency retrieval, automated clinical diagnosis or triage, inference during an NFC tap, and public sharing of original reports. A QR code is in scope as a fallback to the NFC link, with the same bearer-URL security model (owner decision 2026-12-11; see [decisions](10-Decisions/README.md)). Adding another AI model, agent, or data provider requires a defined use case, input/output contract and approval.

## 5. Core journeys

### Patient setup and ongoing care

1. Register, verify the email address, and open the account. A returning verified user resumes the next saved onboarding step or opens the dashboard.
2. Complete personal information, emergency contacts, blood type and conditions, allergies, medications, additional information, and finish setup. Optional report, surgery and responder-note branches appear within additional information.
3. Search dashboard sections, open the relevant editor, validate and save updates, or confirm removal. A later visit retrieves the most recent successful save.
4. Upload a report, inspect extracted candidates with units and source evidence, correct or discard candidates, then submit the confirmed measurements for an assessment. Results are private by default.

### Emergency access

1. Review the exact emergency fields and enable an emergency link. Encode the link onto a card and test it on a supported device.
2. A responder taps the card, opens the browser link, sees the fields currently authorized by the patient, and can call a listed emergency contact.
3. A revoked, invalid, replaced or unavailable link renders a clear status without exposing profile data. Replacing the link invalidates the old link.

## 6. Functional requirements and acceptance

P0 defines a release gate for the stated milestone. P1 denotes a follow-up unless approved as part of that release. Demo evidence refers to the observed emulator or local environment.

| ID | Priority | Requirement | Acceptance and current evidence |
|---|---|---|---|
| AUTH-01 | P0 | Register, sign in/out, verify email, and recover access with Firebase Authentication | Unverified accounts see verification. Successful verification opens setup. Signed-out visits to account routes redirect to login. Emulator journey and reset passed. Real mailbox delivery pending. |
| AUTH-02 | P0 | Make environment-specific verification clear | Local mode explains that Firebase generates a test link. Hosted mode gives resend, failure and already-verified feedback. Demo wording and hosted verification need an acceptance check. |
| PROF-01 | P0 | Save and resume seven-step onboarding | Reload after successful submission opens the saved step for that owner. Back navigation allows review and missing required fields block submission. Local resume verified. |
| PROF-02 | P0 | Add, review, update, and remove private profile data | Edit blood type, conditions, allergies, medication, contacts and optional history. Confirm consequential removals and reload to verify the saved state. Selected local edit and removal paths passed. Full field coverage pending. |
| HOME-01 | P0 | Provide dashboard overview and section search | Search matches section names, shows a no-results state and opens the intended editor. Dashboard reflects saved state after reload. Local test passed. Full Figma parity pending. |
| DOC-01 | P0 | Upload, reopen and remove a private report | Accept supported PDF, JPEG and PNG types within the configured size limit, verify signatures, handle upload failures and confirm removal. Private PDF reopen and removal passed locally. Hosted file access and camera capture pending. |
| OCR-01 | P0 | Extract and review candidate values before inference | Preserve source and units. Unknown or conflicting readings remain unresolved. Patient explicitly confirms values before prediction. Synthetic PDF and image extraction passed in local smoke checks. Broader OCR evaluation pending. |
| AI-01 | P0 | Run inference on six confirmed inputs | Reject missing or invalid fields and unsupported age. Return a research classification or a clear retryable error. The browser only sends the four measurements and two confirmed category codes. Local inference and retry passed. |
| AI-02 | P0 | Save and remove the latest private assessment | Dashboard reflects saved result after navigation. Removal survives reload. Store model and timestamp with inputs. Local behavior passed. Clinical interpretation, authenticated hosted inference and profile-revision handling pending. |
| PRIV-01 | P0 emergency release | Select shared fields and preview exactly what the responder sees | Default sharing is private. Removing a shared field removes it from fresh public requests. Original documents, account details and assessment inputs are excluded from the public projection. Implementation pending. |
| NFC-01 | P0 emergency release | Link, test, revoke and replace an NFC tag | Store only the HTTPS emergency URL on the card. Test with iOS Safari and Android Chrome. Revoked URLs cannot read the projection. Hardware integration pending. Phase 4 adds a QR fallback (owner decision 2026-12-11, same bearer-URL model). Physical card writing and scanning are pending hardware verification; software is verified with emulators and simulated Web NFC only. |
| EMR-01 | P0 emergency release | Open a minimal, anonymous and read-only emergency view | Valid link renders approved fields and call action. Invalid or revoked links show a safe unavailable state. No public listing and no access to the private profile. Implementation pending. |
| SET-01 | P1 | Provide account settings and preferences | Saved name persists. Theme and language choices apply consistently once approved and implemented. Local name update passed. Preferences and visual parity pending. |
| SET-02 | P0 hosted release | Provide account deletion with an explicit confirmation | Verify identity as required, revoke emergency access, delete or retain data under approved policy, and handle partial failures. Deletion implementation and policy pending. |

## 7. Data, permissions and privacy

| Data | Authorized access | Expected lifecycle |
|---|---|---|
| Firebase account and verification state | Account owner and infrastructure services | Created at registration. Used to authorize private routes and data operations. |
| Profile, contacts and setup draft | Verified owner | Save successful submissions and preserve omitted values. Remove data explicitly and verify the saved state. |
| Private PDF and image reports | Verified owner and approved processing path | Enforce owner-derived object paths, allowed types and limits. Remove objects on confirmation and prevent public URLs. |
| OCR candidates | Active patient session | Display source page, matching text and units where available. Discard candidates that are never confirmed. |
| Assessment inputs and result | Verified owner | Store only on explicit save. Include timestamp and model identifier. Invalidate or flag stale results when relevant inputs change in the hosted design. |
| Emergency projection | Anyone holding a currently valid emergency URL | Expose the minimum allowlisted fields. Revoke or replace the URL and retire its projection independently of private data. |

Use Firebase Auth, Cloud Firestore and Cloud Storage with owner-only rules for private data. The public projection is a separate read surface with unlistable access by a high-entropy revocable token. Explicit sharing decisions and token rotation must be enforced at the data boundary. Keep verification codes, emergency URLs, report contents and clinical values out of routine logs and analytics. Use synthetic data for QA and demonstrations. Data retention and deletion policy require approval before hosted rollout.

## 8. AI assessment and OCR

| Input | Unit | Source |
|---|---|---|
| Age | Whole years | Patient-provided value for the demo. Derivation from date of birth requires an approved profile flow. |
| Resting systolic blood pressure | mmHg | Measured resting systolic value |
| Total cholesterol | mg/dL | Explicit total cholesterol result |
| Maximum heart rate achieved | bpm | Measured peak exercise heart rate |
| Recorded sex | 0 female, 1 male | Use the recorded category only. Leave unknown values blank. |
| Chest pain type | 1 typical angina, 2 atypical angina, 3 non-anginal pain, 4 asymptomatic | Use the clinician-recorded classification only. Never infer it from symptoms. |

Tesseract.js reads images and scanned pages. PDF.js reads embedded text and renders scanned PDFs for OCR. Distinguish resting pulse from measured exercise peak heart rate, total cholesterol from LDL and HDL, and the measured result from a predicted target. Keep missing values blank. The local assessment service uses Python and Flask to load trusted scikit-learn Random Forest artifacts. Documentation and provenance for the UCI source data live in the AI service README.

The owner-selected research model `medlink-random-forest-6f-v2` uses six confirmed inputs (15 December 2026). The model supports ages 29–77. Review permits ages through 130. Use the training-only five-fold accuracy of **75.6%** as the primary estimate. Logistic regression also reached 75.6%. The Cleveland holdout was reused after feature selection and yielded **51/61 (83.6%, Wilson 95% interval 72.4–90.8%, ROC AUC 0.913)**. The earlier four-input baseline scored 45/61 (73.8%) with 62.4% cross-validation accuracy.

External accuracy reached 74.8% on eligible Hungarian records and 81.4% on VA records, where balanced accuracy was only 64.9%. No Swiss records qualified. The 85% target remains unmet. Display the uncalibrated per-entry model score separately from cohort accuracy. No diagnostic claims, personal disease probabilities, clinical risk bands or responder publication are approved.

## 9. Experience and non-functional requirements

| ID | Requirement | Acceptance evidence |
|---|---|---|
| UX-01 | Use the approved Medlink Final desktop and mobile designs and shared components | Review screenshots against each Figma reference. Record visual gaps and obtain approval for design changes. |
| UX-02 | Support desktop, portrait and landscape mobile, and keyboard interaction | Verify keyboard focus/order, accessible labels, error/empty/loading/success states, contrast and absence of layout overflow. Full accessibility audit pending. |
| PERF-01 | Render the authorized responder view within 2 seconds under agreed test conditions | Agree device, network, cold-start treatment and representative concurrent load before measuring. Measure full visible profile render. |
| REL-01 | Target 99.5% monthly service availability for the hosted release | Measure against uptime monitoring and define service and incident boundaries. Hosted evidence pending. |
| SEC-01 | Enforce HTTPS on hosted traffic and restrict profile access to verified owners | Verify anonymous, same-owner, unverified and verified cross-owner cases. Cover get/list/create/update/delete, direct object access and revoked links. Partial emulator evidence exists. |
| COMP-01 | Support emergency reading in iOS Safari and Android Chrome | Confirm physical tag behavior on representative devices, with browser response, field visibility and call action recorded. |
| MAINT-01 | Keep implementation auditable and reproducible | Version the model and test fixtures, document commands, link requirements to tests and record decisions and handoffs. |

On errors, preserve safe inputs where appropriate, identify the failed action, and provide retry or recovery. Avoid ambiguous success when a streamed or subsequent read fails. Complete dependency, bundle, performance and visual review before hosted launch.

## 10. Verification and rollout

| Milestone | Release gate |
|---|---|
| Local demo | Demonstrate registration and emulator verification, save/resume, edits and removals, private report OCR, model output and result persistence with synthetic data. Recorded baseline is three passing Playwright scenarios. |
| Hosted patient pilot | Provision Firebase resources and HTTPS hosting, deploy and verify rules, test delivery to a real mailbox, confirm Storage on the hosted origin, secure inference, and complete accessibility and design checks. |
| Emergency pilot | Prove explicit sharing, preview parity, field withdrawal, revocation, unlistability, supported device behavior and the two-second response target. |
| Clinical feature decision | Review model performance and limits against approved acceptance criteria and decide whether any output may be shown beyond the research demo. |

QA must include the horizontal patient journey and focused control tests for search, inputs, output, saving, deleting, updating and removal. Record environment, fixtures, expected behavior, observed outcome, and regression evidence. For product readiness, validate failures and authorization as carefully as successful paths. A passing local build or test suite is evidence for that environment.

## 11. Risks and open decisions

| Risk or decision | Impact | Required decision or evidence |
|---|---|---|
| Emulator and hosted email behavior differ | Users may wait for a Gmail message in local mode | Approve environment-specific copy and verify real mailbox delivery on the hosted build |
| Older or incomplete clinical data | Model performance may drop on new populations | Approve eligible cohorts, evaluation protocol and any intended interpretation |
| OCR misreads labels or units | Incorrect numeric inputs may reach inference | Use source excerpts, require confirmation and benchmark representative synthetic reports |
| Broad or stale emergency sharing | Private data could remain accessible | Approve the publication design and test immediate withdrawal and rotation |
| Lost or damaged card | Users may lose control of the physical entry point | Define replacement procedure and confirm old URLs fail |
| Hosted deployment and data handling | Account and data flows may differ from the local demo | Select hosting regions and owners, retention/deletion policy, operational monitoring and rollback |

## 12. References

- [Approved Figma design](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=7529-29311) and [screen inventory](05-Frontend/README.md)
- [Project goals](../GOALS.md), [roadmap](../PLANS.md) and [report requirements](02-Requirements/README.md)
- [System architecture](03-Architecture/README.md), [Firebase data ownership](06-Firebase/README.md) and [NFC lifecycle](08-NFC/README.md)
- [AI and OCR plan](07-AI-and-OCR/README.md), [AI service README](../ai-service/README.md) and [evaluation results](../ai-service/evaluation.json)
- [QA evidence and gaps](09-Testing/DEMO-QA.md), [current status](STATUS.md) and [handoff](HANDOFF.md)
