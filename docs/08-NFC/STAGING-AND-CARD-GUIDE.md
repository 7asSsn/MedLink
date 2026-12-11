# NFC staging, card specification and programming guide

**Status: physical NFC writing and scanning are pending hardware verification.** No physical card has been tested yet. Everything below about real cards is guidance, not a test result. Software-side behavior is verified with emulators, simulated Web NFC and the emergency URL opened directly in mobile browsers. See `docs/09-Testing` and the Phase 4 PR for exact results.

## 1. Local LAN staging (synthetic data, no external resources)

This runs the full patient-to-responder journey on your computer and lets phones on the same Wi-Fi open it. It uses only the Firebase emulators (`demo-medlink`) and synthetic data. A hosted staging environment on a real Firebase project is an external resource and needs owner approval first.

1. Terminal 1, repo root: `firebase emulators:start --project demo-medlink --only auth,firestore,storage`
2. Terminal 2, repo root: `scripts/staging-lan.sh` (or `scripts/staging-lan.sh 192.168.x.y` to choose the network address)
3. On a phone on the same Wi-Fi, open the printed `http://<ip>:5199/account` and create a synthetic patient. Never use real medical data.
4. Medical Profile → fill synthetic allergies, blood type, conditions, medications and a contact.
5. NFC & Emergency → Manage Visibility → turn sharing on, choose fields and publish.
6. NFC & Emergency → the emergency link and QR appear. **Simulate a card tap** by opening the link on another phone (paste it, or scan the QR with the camera). The responder page should show only the chosen fields.
7. Change visibility, then **Replace lost card** and **Stop sharing**, and confirm that the old link shows "Emergency profile unavailable".

How it works: Vite listens on your LAN address and proxies emulator traffic from the same origin (`frontend/vite.staging.config.js`). The emulators listen on `127.0.0.1`, **but through the proxy anyone on the same Wi-Fi can reach them**. Emulators accept unsigned tokens and an admin bypass, so a person on your network could read or change any staging data. The app's source code is also exposed. The Auth emulator admin API (`/emulator`) is not proxied. Use staging only on a trusted home network, with synthetic data only, and stop it with Ctrl+C when you finish.

Limits: staging is plain HTTP. Browsers allow Web NFC, `navigator.clipboard` and some camera features only on HTTPS, so on staging the app shows the manual instructions and a select-to-copy fallback. Real card writing also needs an HTTPS link, because the app refuses to write `localhost` or private-network links to a card. A physical test therefore needs an approved HTTPS deployment.

## 2. Recommended card

| Item | Recommendation | Why |
|---|---|---|
| Chip | **NXP NTAG215** (504 bytes) or **NTAG216** (888 bytes). NTAG213 (144 bytes) also fits. | NFC Forum Type 2. Read natively by iPhone (XS and newer) and Android, and writable by NFC Tools and Chrome Web NFC. |
| Avoid | MIFARE Classic 1K, MIFARE DESFire, 125 kHz RFID or "proximity" cards, hotel key cards | iPhone cannot read NDEF from MIFARE Classic. 125 kHz is not NFC. |
| Standard | ISO/IEC 14443-A, 13.56 MHz, NDEF-formatted | Needed for background reading in the phone browser |
| Form | PVC ISO card (CR80, 85.6 × 54 mm) for a wallet; **on-metal (anti-metal) sticker** if fixed to a phone case or metal surface | Metal detunes ordinary tags |
| Quantity | At least 2, to test replacement | |
| Printing | Optional: "Emergency Medical ID: tap with phone". Never print medical data, the link or the QR on a card that leaves your control. | The link is a bearer key |

Our link is `https://<host>/e/#<43-character token>`. With the `https://` prefix compressed to one byte, the NDEF record takes about 60–80 bytes depending on the host. The NFC & Emergency screen shows the exact size and which chips fit.

## 3. Programming the card (when you have one)

**Android (Chrome, HTTPS deployment):** NFC & Emergency → **Write to card**, then hold the card flat against the middle of the back of the phone until it says the card was written. Then **Scan to verify**.

**iPhone (any HTTPS deployment):** iPhone browsers cannot write NFC.
1. Install **NFC Tools** (free).
2. MedLink → NFC & Emergency → **Copy link**.
3. NFC Tools → Write → Add a record → URL/URI → paste → OK → Write.
4. Hold the card near the top of the iPhone until it confirms.

**Do not lock** the card (NFC Tools "Other → Lock tag") while testing: a locked card can never be rewritten, so replacement would mean a new card. Password protection is optional and blocks rewriting by others, but if you forget the password the card is lost.

## 4. Testing

Follow `PHYSICAL-CARD-TEST-CHECKLIST.md`. Until every P0 row passes on a real card, NFC-01 stays "hardware integration pending" and NFR-06 stays unverified.

## 5. Security reminders

- The card, the QR and the link are the same bearer key. Anyone who reads any of them can open the shared fields until you replace or revoke.
- **Replace lost card** invalidates the old card and the old QR immediately.
- **Stop sharing** invalidates every card and QR. Turning sharing back on creates a new link, so the card must be rewritten.
- A web page cannot prove that someone physically tapped the card (see README).
