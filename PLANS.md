# MedLink roadmap

Phase 00 awaits review. Phases 01–14 are planned. Module paths describe proposed destinations. For each phase, update its requirement rows, capture test evidence in the session log and record the next owner decision in HANDOFF. Use synthetic records throughout.

| Phase | Depends on | Work | Expected location | Acceptance and verification |
|---|---|---|---|---|
| 00 Foundation | — | Inspect workspace, read report, register design references and handoff | docs/ | All local links resolve and sources are distinguished |
| 01 Requirements and architecture | 00 | Confirm report traceability, owner/public permissions, model revisions and API contract | docs/03-Architecture | Approve public read and revocation contract before building |
| 02 Design audit | 00 | Pair frame states across breakpoints, walk prototype links, approve unresolved states | docs/05-Frontend | Every target route has approved visual references or an explicit gap |
| 03 Frontend foundations | 01,02 | Choose codebase, initialize router, auth boundary, semantic themes, form and layout primitives | frontend/src/app, components, styles | Keyboard and responsive tests pass for shared primitives in both themes |
| 04 Authentication | 03 | Register, verify email, sign in/out, reset credentials, restore sessions and guard routes | features/auth | Exercise emulator success, expired links and unauthorized navigation |
| 05 Onboarding | 04 | Implement seven steps, optional branches, field validation, saved drafts and resume | features/onboarding | Reload and back navigation preserve only the signed-in patient’s draft |
| 06 Dashboard and medical profile | 05 | Read patient summaries, edit sections, show empty and pending assessments | features/dashboard, medical-profile | Save/reload edits and test owner isolation and all dashboard states |
| 07 Private reports and OCR | 06 | Validate uploads, store privately, extract candidates, confirm units and provenance | features/medical-reports, ocr | Reject unsupported files, retry failures and preserve missing values |
| 08 AI assessment | 01,06 | Freeze dataset and features, evaluate model, validate manual and confirmed OCR inputs, persist versioned result | ai-service, features/ai-assessment | Held-out metrics documented and stale responses cannot supersede newer profiles |
| 09 NFC management | 01,06 | Issue, encode, read back, revoke and replace emergency URLs | features/nfc | Replacement invalidates old tag and new tag opens in device browser |
| 10 Emergency Medical ID | 09 | Render sanitized projection, saved assessment when shared, emergency call and unavailable states | features/emergency | Anonymous read-only path passes field exposure and two-second timing tests |
| 11 Settings and privacy | 06,09,10 | Persist visibility, theme and account settings, synchronize projection on withdrawal | features/settings | A removed field disappears on a new anonymous fetch after save |
| 12 Integration and security | 04–11 | Exercise emulator rules, service authentication, concurrent saves and revocation | firebase, tests/integration | Deny cross-owner access, public list/write and private attachments |
| 13 Quality assurance | 12 | Run device, keyboard, contrast, responsive, model, OCR and performance suites | tests, docs/09-Testing | Record fixtures, environment and actual results for each requirement |
| 14 Deployment and demo | 13 | Select Flask host, configure HTTPS, prepare synthetic demo, rollback and evidence | firebase, ai-service, docs | Verify deployed responder journey and reproduce release from documented configuration |

[Frontend plan](docs/05-Frontend/README.md) · [Open decisions](docs/10-Decisions/README.md)
