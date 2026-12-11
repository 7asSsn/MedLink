# NFC lifecycle

Create a cryptographically random opaque bearer identifier. Write only the HTTPS emergency URL to NTAG215 using NFC Tools. Read back on iOS Safari and Android Chrome. Test fresh scan, locked device behavior where supported, network failure, revoked card and replacement. After rotation the old URL cannot retrieve records. Closed, invalid and disabled links show a generic unavailable state. Verify the emergency contact opens the native dialer.

## Security model (Phase 1 decision, 2026-12-10)

The tag stores only `https://<host>/e/#<token>`. It holds no medical data, and there is no QR code. **NFC distributes a bearer URL. A web page cannot prove that the reader physically tapped the card**: anyone who obtains the URL can read the published projection until the patient rotates or revokes it. Exposure is limited by default-off consent, the hardcoded field allowlist, a 256-bit token, and immediate revocation and rotation that take effect on the next server read. Putting the token in the URL fragment keeps it out of server logs and Referer headers. The future responder page must also send `Referrer-Policy: no-referrer` and never log or report the token. Writing the tag on iOS needs an external app such as NFC Tools.
