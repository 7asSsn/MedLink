# Drift report · 2026-12-09

## FIGMA-SCREEN-AUDIT.md

- The protected account screens are still gated by `getDoc(patients/{uid})`. A pending request leaves the animated loader open indefinitely because profile loading has no timeout; the intended Home, Medical Profile, Reports and Settings views cannot be reached until it resolves.
- The account navigation’s NFC & Emergency item only displays “NFC is unavailable in this demo”; tag linking, emergency sharing and responder pages remain unimplemented.
- The rendered assessment accessibility tree names measurement textboxes after their unit placeholders (`years`, `mmHg`, `mg/dL`, `bpm`) instead of their visible clinical labels.
- The current full browser suite has stale expectations for the Back link and Cleveland holdout wording, so its route-level regression is not green (1 passed, 8 failed, 3 skipped).

**Resolution · 2026-12-10:** The accessible-name finding is resolved in code and guarded by a test. The suite is green (13 passed, 3 skipped locally; 5/5 in Pages mode), so the stale-assertion finding is resolved by `ccca94a`. The profile-load timeout now exists (8 s in `patient-data.js`). The NFC finding remains open.
