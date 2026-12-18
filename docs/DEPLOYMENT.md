# Public HTTPS deployment (prepared, not deployed)

Status 2026-12-18: the configuration is in the repository and checked locally. Nothing has been deployed, no paid
plan has been activated and no production rules have been published. Every step marked **Owner** needs Hassan's
approval because it changes a live project or can incur charges.

## What gets deployed

| Part | Where | Prepared in |
|---|---|---|
| Web app (landing, sign-in, account, `/e/` responder page) | Firebase Hosting, `https://<project>.web.app` | `firebase.json` → `hosting` (SPA rewrite, security and cache headers) |
| Firestore and Storage rules | the same Firebase project | `firestore.rules`, `storage.rules` (unchanged, emulator-tested) |
| Research-model API `/api/assessment` | Cloud Run service `medlink-ai`, region `europe-west1`, reached through Hosting (same origin, so the CSP needs no change) | `ai-service/Dockerfile`, `ai-service/.dockerignore` |
| AI Assistant | **not deployed**: separate branch `feat/ai-assistant`, needs a paid OpenRouter key | `docs/07-AI-and-OCR/ASSISTANT.md` on that branch |

Hosting headers (checked with the Hosting emulator on 2026-12-18): all routes `nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-cache`; `/assets/**` immutable for a year;
`/e` and `/e/**` `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`.
The Content Security Policy is the build's `<meta>` policy (no localhost sources in production builds).

## Steps

1. **Owner – choose the project.** Use the existing Firebase project or a new one; never the emulator project `demo-medlink`.
2. **Owner – billing.** Cloud Storage for Firebase and Cloud Run need the pay-as-you-go **Blaze** plan
   (no-cost quotas still apply). In Google Cloud Billing, add a **budget alert** (for example US$1) before anything else.
3. **Owner – Authentication.** Firebase console → Authentication → Sign-in method: enable Email/Password.
   Settings → Authorized domains: keep `<project>.web.app` and `<project>.firebaseapp.com`; add a custom domain only if one is used.
   Templates: the verification and password-reset emails link to the Firebase action page, which works on HTTPS.
4. **Web config.** Copy `frontend/.env.example` to `frontend/.env.production.local` (git-ignored) and fill in the four
   `VITE_FIREBASE_*` values from Project settings → Your apps → Web app. These are public client identifiers, not secrets.
5. **Build.** `cd frontend && npm ci && npm run build` (do **not** set `VITE_FIREBASE_EMULATORS`).
6. **Owner – rules.** `firebase deploy --only firestore:rules,storage --project <project>`.
7. **Owner – model API (optional).** With the Google Cloud CLI (`gcloud`, not installed on this Mac yet):
   `gcloud run deploy medlink-ai --source ai-service --region europe-west1 --allow-unauthenticated --max-instances 1 --memory 512Mi --project <project>`.
   The image trains from the public UCI data and refuses to build if the published 51/61 holdout does not reproduce.
   To skip it, delete the two `/api/assessment` rewrites in `firebase.json`; the Assessment page then shows
   "The assessment service is unavailable. Try again." and the rest of the app works.
8. **Owner – web app.** `firebase deploy --only hosting --project <project>`.
9. **Verify before writing any card.** On a phone with mobile data (not the same Wi-Fi):
   register a synthetic account, verify the email, complete setup, turn on sharing in Manage Visibility,
   open NFC & Emergency → Show link, open that `https://…/e/#…` link in a private window: only the shared fields appear.
   Stop sharing, reload: "Emergency profile unavailable". Then follow `docs/08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md`.

## Costs (estimates, 2026-12-18; check the official pricing pages before activating)

| Item | Expected at demo scale | Notes |
|---|---|---|
| Firebase Hosting | US$0 | Free quota about 10 GB stored and 360 MB/day transfer; the build is 18 MB |
| Firestore, Authentication | US$0 | Within the daily no-cost quotas for a demo |
| Cloud Storage for Firebase | US$0 within quota | Requires Blaze since 2024–2026 changes; `*.firebasestorage.app` buckets are billed as Cloud Storage beyond the free tier |
| Cloud Run `medlink-ai` | US$0 within free tier | Free tier about 180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests a month; `--max-instances 1` limits scale (the endpoint has no rate limit, so keep the budget alert); 512 MiB is a starting value, not yet measured. Building the image uses Cloud Build and Artifact Registry, which can add a few cents |
| Custom domain | optional, about US$10–15 a year | `*.web.app` HTTPS is free |
| AI Assistant (OpenRouter) | **not activated** | Pay per use; set a hard credit limit on the key first. The code allows up to 500 requests a day in total; each can make several model calls and web searches |
| NFC cards | about US$1–2 each | NTAG215/216 |

Sources: [Firebase pricing](https://firebase.google.com/pricing),
[Cloud Storage for Firebase changes FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024),
[Cloud Run pricing](https://cloud.google.com/run/pricing).

## Not verified here

The Docker image was not built (it downloads a base image and packages), Cloud Run and Hosting were not deployed,
and Safari/iOS behaviour under the production CSP has not been checked on a device.
