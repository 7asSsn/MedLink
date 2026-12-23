# University staging only

Target **medlink-staging-a90e4b**. The existing https://medlink-staging-a90e4b.web.app site currently serves a UI preview. Its assessment health path returned HTML on review. No live Firebase data was used. Keep Pages, production and emulator network bindings unchanged.

## Approval gate

Billing is disabled. Stop before enabling Blaze or creating resources. Obtain approval for staging billing, a working billing account, Storage, Cloud Run, Cloud Build and Artifact Registry. Storage capacity, operations, data transfer, compute, requests, builds, image storage and Firestore operations can cost money. Set budget alerts and quotas before deployment. Alerts do not cap spending. Agree a test window and access controls for the synthetic demo. Never invite real patients. Email verification alone does not restrict registration to testers.

[Storage requirements](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) · [Run costs](https://cloud.google.com/run/pricing) · [Firebase pricing](https://firebase.google.com/pricing)

## Prepare offline and build

1. Use a clean release checkout. Preserve the original local model and copy only the verified joblib and metrics into ai-service/artifacts outside Git. Do not fetch or train in the image. Verify the SHA-256 values in ai-service/release.py before loading. The six-input research forest scored 51/61 on the reused holdout (83.61%) and 75.62% in training cross-validation. Confidence is not patient risk.
2. Install the pinned requirements in a local Python environment and run the commands below. The build reads public web settings through an authenticated Firebase CLI. Use a fresh output directory. Only the default frontend/dist is used by firebase.json. The target must use Firebase Storage, with no emulator, Pages or Supabase override.
3. The source upload allowlist excludes data, local configuration and other artifacts. Check the upload file list from ai-service before sending anything. It should contain only Dockerfile, requirements.txt, app.py, bootstrap.py, train.py, release.py, evaluation.json and the two pinned artifact files. Use a clean, isolated workspace and never upload a credential.

```sh
(cd ai-service && python -c 'from release import create_app; create_app()')
(cd frontend && npm ci && npm run typecheck)
node scripts/build-university.mjs
(cd ai-service && gcloud meta list-files-for-upload)
```

## After approval only

1. Confirm the project ID, active operator, authorized web domain and email/password provider. Record the previous Hosting release, both rulesets and any Cloud Run revision and IAM policy. Keep the existing eur3 Firestore database. Create the default medlink-staging-a90e4b.firebasestorage.app bucket in an approved EU location in locked mode. Check soft deletion and retention. Enable only required APIs. No data until rules are active.
2. Publish both restrictive rules. Test owner and non-owner access with synthetic fixtures before opening the demo. Never loosen the rules to fix an access error.
3. Build the API in europe-west1 using a dedicated runtime identity without access to patient records. The public stateless inference service must accept only synthetic inputs. Keep max instances at one and min instances at zero. The same-origin Hosting rewrites route both the assessment and health paths to medlink-ai. Deploy Hosting last. Do not run these commands before approval.

```sh
P=medlink-staging-a90e4b
firebase deploy --only firestore:rules,storage --project "$P" &&
gcloud run deploy medlink-ai --project "$P" --source ai-service --region europe-west1 \
  --service-account "${DEMO_RUNTIME_IDENTITY:?set approved staging runtime identity}" \
  --allow-unauthenticated --min-instances 0 --max-instances 1 --memory 512Mi &&
firebase deploy --only hosting --project "$P"
```

## Acceptance on the deployed origin

- GET /api/assessment/health must return JSON ready true, model medlink-random-forest-6f-v2 and X-MedLink-Model-SHA256 matching release.py. HTML is failure. POST /api/assessment with age 54, trestbps 130, chol 246, thalach 150, sex 1 and cp 3 must succeed. Missing inputs must fail. Follow DEMO.md with synthetic values only.
- Use two separate browser profiles and two controlled synthetic accounts. Register, verify email, log in, save and reload. Upload a searchable PDF, a synthetic scan and a photo. Confirm OCR values manually. Verify the other account cannot list, read, replace or delete the first account's files or record.
- Share blood type only. Copy the exact generated /e/# link. In a signed-out browser block /api/assessment* and confirm the blood type appears without the hidden allergy. Revoke and refresh. Republish with a new link. Check English and Arabic at phone width. Follow 08-NFC/PHYSICAL-CARD-TEST-CHECKLIST.md on real hardware. Never put a live bearer link in logs or Git.
- Close other sessions before deleting the synthetic account. Settings → Security → Delete demo account → enter current password → Permanently delete. A wrong password must leave all data intact. Verify the shared record, active files, private profile and Auth login are gone and the second owner is unaffected. Recheck the new link signed out. If cleanup stops, retry with the same account. The revoked token record retains the UID for anti-reuse. This client workflow is not an atomic cross-service erase, a guarantee against concurrent writes or a backup purge. Confirm retention policy before wider use.

## Rollback

Stop the demonstration and revoke active links. Restore the recorded Firebase Hosting release in the staging console. Route Cloud Run traffic to the previous known-good revision, or remove public invocation for a first deployment. Restore only previously verified restrictive rules or deny all access if no safe ruleset exists. Verify access and inspect costs. Separately clean up synthetic fixtures and unused build images with owner approval. Code rollback does not undo data deletion or stop all charges.
