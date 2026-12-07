# Run the MedLink frontend

Use Node.js 22.12+ or a compatible newer version and npm. In this directory run npm ci followed by npm run dev. Open the printed local address at /login. Use /register and /forgot-password for the linked account actions. Run npm run build to create dist for hosting.

## Connect a development Firebase project

1. Create or select a development project in the [Firebase console](https://console.firebase.google.com/). Register a Web app under Project settings → General → Your apps.
2. Copy .env.example to .env.local in this directory. Map the web app’s apiKey, authDomain, projectId and appId to the corresponding VITE_FIREBASE variables. Restart Vite after changes. Only web client configuration belongs here. Admin credentials belong on a trusted server.
3. In Authentication → Sign-in method enable Email/Password. In Settings → Authorized domains add localhost for local testing if absent. Use localhost when testing OAuth. Create a synthetic user under Authentication → Users or use /register.
4. To activate the mobile sign-in buttons enable Google, Facebook and Apple separately in Firebase. Google requires a support email. Configure Facebook and Apple developer credentials and register the Firebase callback URL with each provider. Keep provider secrets in the provider/Firebase consoles.
5. Test successful and invalid sign-in, account creation and password-reset delivery with a synthetic address. With no configuration the UI previews locally and requests report that setup is needed.

## Later project services

- Patient profiles need a Firestore database, a selected data location and owner-scoped rules verified with emulators.
- Private medical reports need Cloud Storage, a billing review, per-user object rules and a deletion policy. OCR requires a selected engine and synthetic evaluation files.
- Assessment needs Python, Flask and the versioned scikit-learn model, approved input units and thresholds, and a separately deployed inference service.
- NFC testing needs an NTAG215, NFC Tools, an HTTPS emergency URL and representative iOS and Android phones.
- For Hosting, configure frontend/dist as the public directory when running the Firebase CLI from repository root, with a rewrite to /index.html for SPA routes. Select and verify the deployment project before publishing.

[Web SDK](https://firebase.google.com/docs/web/setup) · [Password authentication](https://firebase.google.com/docs/auth/web/password-auth) · [Hosting](https://firebase.google.com/docs/hosting/quickstart)

## Local QA demo

Run these in separate terminals from the repository root after installing the frontend dependencies and training the AI artifact. Use Java 21 and the Firebase CLI.

```sh
firebase emulators:start --project demo-medlink --only auth,firestore,storage
ai-service/.venv/bin/python ai-service/app.py
VITE_FIREBASE_EMULATORS=true npm --prefix frontend run dev -- --port 5188 --strictPort --bypass-lock
npm --prefix frontend test
```

The local QA app is at http://127.0.0.1:5188/login. The test suite uses Chrome and creates its own synthetic identities in the emulator. The emulator mode is development-only. The local Firestore and Storage rules apply only to the demo emulator until the cloud resources and rules are provisioned and deployed separately. [QA report](../docs/09-Testing/DEMO-QA.md)

## GitHub Pages preview

[Open the public preview](https://7asssn.github.io/MedLink/). GitHub Actions builds the existing React screens and publishes static route entry points. The preview uses Firebase Authentication for email/password accounts, verification and password reset. Configure the four Firebase web values from `.env.example` as GitHub Actions repository variables. Verified accounts open the setup flow and dashboard. Use sample details. The Pages build keeps the preview profile in the current tab and clears it on sign-out. Use the Firebase emulator environment described above for cloud-style medical-profile persistence, private reports and Flask inference.
