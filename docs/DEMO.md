# MedLink presentation demo (local, synthetic, no billing)

The complete demo runs on one laptop: Firebase **emulators** (Auth, Firestore, Storage), the
**Flask** assessment service and the **Vite** web app. Nothing touches a real Firebase project.
The HTTPS staging site (https://medlink-staging-a90e4b.web.app) is a UI preview only: it stays on
the free Spark plan, so it has no Storage bucket and no Flask backend.

## Start

From the repository root:

```bash
scripts/demo.sh
```

Open http://127.0.0.1:5186/login. Every run starts from the same fresh state (the emulators are
wiped and re-seeded). `Ctrl+C` stops everything the script started. Logs: `.data/demo/`.
To reset the demo data between rehearsals without restarting, run
`MEDLINK_DEMO_WIPE=1 node scripts/demo/seed.mjs`. It erases the local emulators, but refuses (and
erases nothing) if they hold any account other than the two demo accounts, so it cannot wipe a
developer's or a test run's emulators by mistake.

Automated rehearsal of the whole flow (with the demo running): `node scripts/demo/rehearse.mjs`
(add `OFFLINE=1` to fail on any request that leaves the laptop).
Without a running demo, on isolated ports: `MEDLINK_REHEARSE=1 MEDLINK_PORT_OFFSET=700 scripts/test-stack.sh`.

To let a phone or second laptop on the same Wi-Fi use it (plain HTTP):

```bash
scripts/demo.sh --lan
```

The URL printed is `http://<lan-ip>:5199/login`. Trusted networks only: the emulators are reachable
through the dev proxy.

### One-time prerequisites (need internet once)

- Node.js 20+, `npm ci` in `frontend/` (the script runs it if `node_modules` is missing)
- Firebase CLI and a Java 21 runtime; run the emulators once so the CLI caches the emulator jars
- Python 3.12: the script creates `ai-service/.venv` and installs `requirements.txt` on first run
- The four verified UCI files in `ai-service/data/` (`python3 ai-service/bootstrap.py --fetch`, or
  `--from <heart+disease.zip>` offline). `scripts/demo.sh` checks them first and stops with these
  instructions if they are missing; it trains the model on first run if `ai-service/artifacts/` is missing.
- Preflight before presenting offline: `ai-service/.venv/bin/python ai-service/bootstrap.py --check`.

Full clean-machine steps: [SETUP.md](SETUP.md).

After that, the demo runs with Wi-Fi off.

## Synthetic accounts

| Account | Email | Password |
|---|---|---|
| Demo patient (Layla Hassan) | `demo.patient@example.test` | `MedLinkDemo-2026!` |
| Second account (privacy check) | `demo.other@example.test` | `MedLinkOther-2026!` |

These exist only in the local emulators and are recreated on every start.

Seeded for the demo patient: a complete Medical Profile, a **published emergency profile**
(consent on, all groups shared; Home shows "Ready to share"), and a private sample report
`MedLink-sample-report.pdf` in My Reports (Age 54, systolic BP 130, cholesterol 246, max HR 150).
The same PDF is saved at `scripts/demo/sample-report.pdf` for the upload step.

## Presentation running order (about 8 minutes)

1. **Landing** (`/`): hero with the Ferrofluid spot (desktop pointer reacts), scroll for the text effects.
2. **Sign in** as the demo patient. **Home**: the 3D anatomy model (BodyParts3D, CC BY 4.0) turns
   360° once; drag it left/right to rotate. Point out "Not assessed yet", Quick Access and "Ready to share".
3. **AI Assessment**: enter age 54, resting systolic BP 130 mmHg, total cholesterol 246 mg/dL,
   maximum exercise heart rate 150 bpm, sex Male and chest pain type Non-anginal pain → **Review values** → run. Show the research result (Flask, local).
4. **My Reports**: Browse Files → `scripts/demo/sample-report.pdf` → **Save to My Reports**
   (chip turns to Saved only after the save is confirmed). Filter All / PDFs / Images.
   Refresh the page: the report is still there. **Review with OCR** to reopen it.
5. **Profile photo**: Settings (or the header avatar) → Edit photo → choose any synthetic image → Save.
6. **Emergency profile**: open the emergency link printed by `scripts/demo.sh` in a
   **private/incognito window** (signed out). Only the shared fields appear, no photo.
7. Optional: **Manage visibility → Stop sharing**, then reload the private window:
   "Emergency profile unavailable".

## What needs internet

Nothing during the demo once the prerequisites above are installed. Opening the HTTPS staging
preview or GitHub obviously does.
