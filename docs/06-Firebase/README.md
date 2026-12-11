# Data ownership and publication proposal

| Record | Writer | Reader | Contents |
|---|---|---|---|
| Private profile and setup draft | Authenticated owner | Owner | Structured history, contacts, step, revision |
| Report metadata and private object | Owner-scoped upload | Owner and approved processor | Object reference, verified type, status, retention |
| Assessment | Verified inference persistence path (decision pending) | Owner | Confirmed inputs, model version, timestamp, profile revision, result |
| Visibility and card management | Owner | Owner | Field allowlist, active identifier and revision |
| Emergency projection | Validated publisher | Anonymous exact active-token lookup | Only shared fields and permitted saved result |

Deny anonymous list and write, cross-owner reads and attachment downloads. Rebuild the projection from an explicit allowlist on medical or visibility edits. Atomically invalidate previous token on replace. Prevent stale writes from republishing withdrawn fields. Disable persistent public caching and remove tokens from telemetry, referrers and logs. Decide between rule-validated atomic writes and a trusted publisher after emulator proof. Public clients must never receive the private document.

## Emergency data contract · Phase 1 (implemented 2026-12-10, emulator-verified)

This section supersedes the proposal above for the emergency projection. In particular, **no assessment result is ever published**, which replaces "permitted saved result". The choice between rule-validated writes and a trusted publisher is decided in favour of **rule-validated atomic writes**, which work on any Firebase billing plan.

| Document | Readable by | Writable by | Contents |
|---|---|---|---|
| `patients/{uid}` | Verified owner (`get` only) | Verified owner | Existing profile; `sharing` `{consent, consentVersion, consentedAt, enabledFields, token}`; `emergency`, the canonical values in named slots |
| `emergencyOwners/{token}` | Nobody | Verified owner: create once, then `revoked` false → true only; never deleted | `{uid, revoked}`, a private and immutable ownership tombstone |
| `emergencyProfiles/{token}` | Anyone, by exact token (`get` only; no `list` or queries) | Verified token owner, only in step with the private record | Enabled allowlisted fields, `schemaVersion`, `updatedAt` |

- **Allowlist (hardcoded in the rules):** `fullName`, `bloodType`, `allergies` (`a1`–`a5`), `conditions` (`c1`–`c7`), `medications` (`m1`–`m5`), `contacts` (`k1`–`k3`), `responderNote`. Enum values match the onboarding options. Sharing and every field are off by default. The full name is shared only when explicitly enabled.
- **Token:** 32 random bytes (`crypto.getRandomValues`) encoded as base64url, 43 characters. The rules reject any other format. A token is never reused: its tombstone is permanent.
- **Consistency:** a change to consent, enabled fields, values or the token must rewrite the public projection in the same batch. The public rule requires every published value to equal the validated private value. Reads re-check the owner's current private record, so a withdrawn, rotated, stale or orphaned projection is never served.
- **Rules budget:** Firestore evaluates at most 1,000 expressions per request. Private values are validated strictly, but only for groups that change. `frontend/src/emergency-data.js` therefore commits one field group per atomic batch, then the sharing change, then removals. Every commit leaves the private and public records consistent. A maximum-size record (all 20 slots at maximum length) is covered by tests.
- **Code and evidence:** `firestore.rules`, `frontend/src/emergency-data.js`, `frontend/tests/emergency.spec.js`.
