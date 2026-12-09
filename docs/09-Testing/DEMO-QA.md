# MedLink demo QA · 7 December 2026

## Reproduce

Use Chrome, Java 21, the Firebase CLI and the installed project dependencies. Run Firebase emulators from the repository root for Auth, Firestore and Storage with project `demo-medlink`. Start the trained Flask service and run Vite with `VITE_FIREBASE_EMULATORS=true` on port 5188. Run `npm test` from `frontend/`. See the [demo commands](../../frontend/README.md). The test suite creates synthetic emulator identities and uses the real loopback model.

## Findings and retest

| Finding | Fix | Evidence |
|---|---|---|
| Setup progress disappeared on reload | Save each submitted step to owner-scoped Firestore and resume its saved position | Patient journey reloads after the first save and verifies the next step |
| Dashboard had no working search or direct editing | Filter dashboard shortcuts by section name and link them to edit controls | Search matches and empty results verified; changed blood type and account name survive reload |
| Report library was a placeholder | Store files behind owner-only Storage rules, check file signatures, reopen for OCR and confirm removal | Invalid PDF rejected; synthetic PDF lists after reload and reopens with the correct source-tagged exercise heart rate; cancellation and removal verified |
| Report mutation could appear to fail after a successful write | Distinguish mutation success from re-list failure | Branch reviewed in code. Interrupted re-list still needs a fault-injection test |
| Assessment output was temporary | Save or remove the latest research assessment | Live Random Forest response saved, visible on dashboard, removed and still absent after reload |
| Wrong-password errors were generic in the Auth emulator | Map the Firebase invalid-credential variants consistently | Old password rejected and new password accepted after emulator reset |
| Mobile onboarding header stacked unintentionally | Use the intended horizontal header arrangement | CSS corrected after visual inspection at 402 pixels |
| Privacy checks lacked a separately verified user | Test attempts with a verified second account | Anonymous and verified cross-owner Firestore reads denied, cross-owner update denied and both unauthorized Storage listings denied |
| Production model accuracy target remains unmet | Retain measured results and research-demo wording | Random Forest: Cleveland 73.8% (45/61), Hungary 58.1% (157/270), VA 77.5% (79/102); Swiss cohort has no eligible four-feature records. See [evaluation](../../ai-service/evaluation.json) |

## Verification gates

**Final local rerun:** 3 Playwright scenarios passed in 4.9 seconds. The separate seeded-account login smoke check also passed.

- Horizontal patient journey covers registration, verification gate, profile setup, secondary contact removal, allergy add/remove, report upload/reopen/remove, dashboard search, update, assessment save/remove and sign-out.
- Focused checks cover keyboard entry into password recovery, password visibility, reset-password action code, CSV import, inference outage and retry, invalid age rejection and no horizontal overflow on the assessment at 1440, 874, 402 and 320 px. Synthetic desktop assessment and mobile onboarding were visually inspected. Prior PNG OCR smoke testing passed separately.
- JavaScript syntax checks, Python compilation and Vite build passed. The build warns about a large entry bundle. The repo has no configured linter, static type checker or coverage gate.
- One fresh-context EGM Goldfish reviewer audited QA evidence. The report now specifies the local runbook, precise scope for assertions and open gaps. A single review round does not establish convergence.

## Open before final release

- Full visual parity with Figma still needs a screen-by-screen check. The dashboard and My Account page currently implement a subset of their reference layouts and controls.
- Preferences, privacy controls, public Emergency Medical ID preview and account deletion are incomplete. Physical camera capture, OAuth and real inbox delivery have not been verified.
- The local QA demo uses emulators. Real Firestore and Storage provisioning, rules deployment, report access on hosted origins and deployment verification remain pending.
- Inference is a loopback research endpoint. Hosted authentication, stale assessment detection, trusted result publication and clinical validation remain pending.
- Complete negative coverage for Storage object reads, writes and deletes, Firestore listing and delete, network-interrupted writes and accessibility audit. NFC hardware remains excluded from this round.
