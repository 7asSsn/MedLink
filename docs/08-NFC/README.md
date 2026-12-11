# NFC lifecycle

Create a cryptographically random opaque bearer identifier. Write only the HTTPS emergency URL to NTAG215 using NFC Tools. Read back on iOS Safari and Android Chrome. Test fresh scan, locked device behavior where supported, network failure, revoked card and replacement. After rotation the old URL cannot retrieve records. Closed, invalid and disabled links show a generic unavailable state. Verify the emergency contact opens the native dialer.

## Security model (Phase 1 decision, 2026-12-10)

The tag stores only `https://<host>/e/#<token>`. It holds no medical data. A QR code encoding the same URL is an owner-approved fallback from 2026-12-11 (hidden by default; the UI warns that anyone who sees it can open the profile). **NFC distributes a bearer URL. A web page cannot prove that the reader physically tapped the card**: anyone who obtains the URL can read the published projection until the patient rotates or revokes it. Exposure is limited by default-off consent, the hardcoded field allowlist, a 256-bit token, and immediate revocation and rotation that take effect on the next server read. Putting the token in the URL fragment keeps it out of server logs and Referer headers. The future responder page must also send `Referrer-Policy: no-referrer` and never log or report the token. Writing the tag on iOS needs an external app such as NFC Tools.

## Phase 4 NFC management · 2026-12-11

Implemented in `frontend/src/nfc-screen.jsx`, `nfc-screen.css` and the pure module `frontend/src/nfc.js` (URL builder, https writability check, NDEF URI and Type 2 TLV encoding, NTAG213/215/216 capacity, Web NFC write and scan with timeouts). Rotation uses `rotateEmergencyToken` and stop sharing uses `withdrawEmergencyConsent`. No outcome is shown before server acknowledgement. The security model above is unchanged. Owner decisions: QR fallback approved (hidden by default, same bearer-URL risk); physical card testing pending hardware; hosted staging not approved, so local LAN staging is used (see [decisions](../10-Decisions/README.md)).

- Setup and test guides: [STAGING-AND-CARD-GUIDE.md](STAGING-AND-CARD-GUIDE.md) and [PHYSICAL-CARD-TEST-CHECKLIST.md](PHYSICAL-CARD-TEST-CHECKLIST.md).
- Simulated: Android Chrome Web NFC write and scan are covered by simulation only. iPhone and desktop use NFC Tools steps.
- Open: physical tap on NTAG215 (owner hardware); real iOS Safari and Android devices (NFR-06); HTTPS deployment needed before card writing (approval required); the dev-only allowance to write development links in DEV builds; the bundle still includes Firebase Auth and Storage on `/e`.
