# MedLink • Source submission

MedLink lets patients manage a private profile and choose which information an emergency responder can read using a revocable NFC link. The project includes a research assessment and patient-reviewed OCR. Use synthetic patient profiles only.

## Local demonstration

Follow [SETUP](docs/SETUP.md) for prerequisites and [DEMO](docs/DEMO.md) for the walkthrough. Start in the extracted MedLink directory. Use Node 24, Python 3.12, Java 21, Firebase CLI, Chrome and Bash. The first installation requires internet access. No cloud credentials or paid plan are required for the local demo.

```bash
(cd frontend && npm ci)
python3.12 ai-service/bootstrap.py --venv
python3.12 ai-service/bootstrap.py --fetch
bash scripts/demo.sh
```

The bootstrap utility checks the public UCI data against pinned checksums. The launcher trains the model on first use and starts Firebase emulators, Flask and Vite. Open the local URL printed by the launcher. Stop with Ctrl+C before running automated browser tests.

## Source map

- frontend contains React, browser OCR, the emergency view, NFC handling, assets, tests and third-party notices.
- ai-service contains Flask, training, evaluation, a separate training-only comparison and tests. The six-input classifier is a research demonstration. See [AI service notes](ai-service/README.md).
- firebase.json, firestore.rules and storage.rules configure the local services and access controls.
- supabase contains the optional hosted storage function, SQL and mock tests. Leave this integration disabled for the local demo.
- scripts and tools contain demo, verification and catalog utilities.

## Verification after setup

```bash
(cd frontend && npm run typecheck && npm run build)
(cd ai-service && .venv/bin/python -m unittest discover -s tests)
node --test frontend/unit/*.test.mjs supabase/functions/medlink-files/*.test.mjs
bash scripts/test-stack-args.test.sh
bash scripts/test-stack.sh
```

Dependencies, local state, credentials, raw datasets and generated model binaries are excluded. The sample PDF under scripts/demo is a synthetic test input.
