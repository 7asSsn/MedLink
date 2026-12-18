# MedLink setup guide (clean machine, local and synthetic only)

This guide takes a fresh copy of the source (the submission ZIP or a Git checkout) to a running local
demo and a full test run. Everything runs on one computer: Firebase **emulators** (project
`demo-medlink`), the Flask research model on `127.0.0.1`, and the Vite web app. No real Firebase
project, no real patient data, no billing.

## 1. Prerequisites (internet needed once)

| Tool | Version used for the recorded results | Why |
|---|---|---|
| Node.js + npm | Node 24 (CI), 20+ works | web app, tests, demo scripts |
| Python | 3.12 | research model (Flask, scikit-learn) |
| Java runtime | 21 | Firestore emulator |
| Firebase CLI | 15.x (`npm i -g firebase-tools`) | emulators only; deployment is a separate, owner-approved step (`docs/DEPLOYMENT.md`) |
| Google Chrome | current | Playwright runs the tests in Chrome |
| `zip`, `curl`, `nc` | macOS/Linux defaults | scripts |

## 2. Install

From the folder that contains `frontend/`, `ai-service/` and `scripts/`:

```bash
cd frontend && npm ci && cd ..
```

```bash
python3.12 ai-service/bootstrap.py --venv
```

### Model data (UCI Heart Disease, CC BY 4.0)

The four processed UCI files are not stored in the source. `bootstrap.py` installs them only if
their SHA-256 hashes match the files the recorded model was trained on (the same hashes CI checks).

```bash
python3 ai-service/bootstrap.py --fetch
```

Offline alternative, from a copy of `heart+disease.zip` (or a folder with the four `processed.*.data` files):

```bash
python3 ai-service/bootstrap.py --from /path/to/heart+disease.zip
```

Then train and confirm the published holdout result reproduces (51/61 correct, 83.61%; model `medlink-random-forest-6f-v2`):

```bash
ai-service/.venv/bin/python ai-service/bootstrap.py --train --check
```

Without the data, `train.py`, `scripts/demo.sh` and `scripts/test-stack.sh` stop with these
instructions instead of a stack trace.

## 3. Presentation demo

```bash
scripts/demo.sh
```

Open http://127.0.0.1:5186/login. The script refuses to start if any MedLink port is busy, starts
fresh emulators, seeds the synthetic demo patient and prints the demo accounts and an emergency link.
`Ctrl+C` stops everything it started. Running order and accounts: [DEMO.md](DEMO.md).

Before presenting offline, run the preflight with Wi-Fi still on:

```bash
ai-service/.venv/bin/python ai-service/bootstrap.py --check
```

## 4. Full automated test run (as CI)

```bash
scripts/test-stack.sh
```

Starts fresh emulators, Flask, the Vite app and the Pages-mode app on the CI ports, runs every
Playwright spec, then the Pages-only cases. Results and logs: `.data/test-stack/<time>/`.
If another MedLink stack is already running, shift every port instead of stopping it:

```bash
MEDLINK_PORT_OFFSET=700 scripts/test-stack.sh
```

Vite allows one dev server per project folder. If `scripts/demo.sh` is running from the same folder, the test
stack cannot start its own web server; stop the demo first, or run the stack from a separate copy of the
source (for example the extracted source ZIP).

Presentation rehearsal on isolated ports (seeds the synthetic demo patient, then runs every demo step):

```bash
MEDLINK_REHEARSE=1 MEDLINK_PORT_OFFSET=700 scripts/test-stack.sh
```

Other checks:

```bash
cd frontend && npm run typecheck && npm run build && npm run build -- --mode pages --base /MedLink/ && npm audit --omit=dev
```

```bash
ai-service/.venv/bin/python -m unittest discover -s ai-service/tests
```

## 5. What is local-only

- **Email verification and password reset.** On `127.0.0.1`/`localhost` with the emulators, the app
  offers a one-click "Verify demo account" and a local password reset that reads the emulator's
  mailbox. Production builds and the LAN mode (`scripts/demo.sh --lan`) never show these; they use
  the normal verification email and reset link.
- **Public GitHub Pages preview.** A UI preview only: sign-in, the database and the emergency page are
  disabled there by design.
- **NFC.** Writing and scanning need HTTPS and a phone with Web NFC (Android Chrome). Over the local
  HTTP demo the NFC screen explains this; the QR code and link work everywhere.
