# Physical NFC card test checklist (owner)

Automated tests simulate Web NFC in a desktop browser. They do **not** prove a real card works. This checklist is the physical test. Record each result honestly; leave a row blank if you could not run it.

## Before you start

- [ ] 2 blank **NTAG215** or **NTAG216** cards or stickers (NTAG213 also fits the link, but has little spare space)
- [ ] An Android phone with Chrome and NFC switched on
- [ ] An iPhone XS or newer, with the free **NFC Tools** app installed (iPhone cannot write cards from a web page)
- [ ] MedLink running on an **HTTPS** address the phones can reach. `localhost` links work only on your computer and must never be written to a card. The GitHub Pages preview does not connect to Firebase, so a real card test needs an HTTPS deployment. A hosted Firebase project or a public tunnel is an external service and needs owner approval first.
- [ ] A synthetic test patient with sharing on: some allergies, a blood type and one emergency contact (use your own number)

## Write

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 1 | Android: NFC & Emergency → **Write to card**, then hold card 1 to the back of the phone | "The card accepted the link." (this is not a test result) | | |
| 2 | iPhone: NFC & Emergency → **Copy link**, then in NFC Tools: Write → Add a record → URL/URI → paste → Write, holding the card near the top of the phone | NFC Tools says the write succeeded | | |
| 3 | Do **not** lock or password-protect the card during testing | Card stays rewritable | | |

## Read (responder)

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 4 | Android, screen unlocked: tap card 1 | Chrome opens the Emergency Medical ID within about 2 s | | Time: |
| 5 | iPhone, screen on: tap card 1 (tap the notification if one appears) | Safari opens the Emergency Medical ID | | Time: |
| 6 | Check the page content | Only the shared fields appear; allergies come first | | |
| 7 | Tap the contact's **Call** button | The phone dialer opens with the correct number | | |
| 8 | Switch to Arabic on the page | Text reads right to left and the medical values are unchanged | | |
| 9 | Airplane mode, then tap | Network error with **Retry**; Retry works once you are back online | | |
| 10 | Locked phone: tap | Note what happens (behaviour differs by device) | | |
| 11 | Android: NFC & Emergency → **Scan to verify** with card 1 | "Link matches." | | |
| 12 | Scan the **QR code** with each phone's camera | The same Emergency Medical ID opens | | |

## Replace and revoke

| # | Step | Expected | Result | Notes |
|---|---|---|---|---|
| 13 | **Replace lost card**, then write card 2 | New link written | | |
| 14 | Tap the old card 1 | "Emergency profile unavailable" (generic) | | |
| 15 | Tap card 2 | The current profile opens | | |
| 16 | Scan the old printed QR, if you printed one | "Emergency profile unavailable" | | |
| 17 | Android: **Scan to verify** with card 1 | "Old or different link." | | |
| 18 | **Stop sharing**, then tap card 2 | "Emergency profile unavailable" | | |
| 19 | Turn sharing back on, then tap card 2 | Still "Emergency profile unavailable": re-enabling creates a new link. Rewrite the card. | | |

## Record

Devices and OS versions: ____________ · Card type: ____________ · Date: ____________ · Tester: ____________

Send the completed table back. It becomes the NFR-06 evidence in `docs/09-Testing` and closes NFC-01 "hardware integration pending" **only if every P0 row (1, 2, 4–7, 13–15, 18) passed**.
