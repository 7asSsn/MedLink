# MedLink demo script (about 6 minutes, local and synthetic)

Before the session, with Wi-Fi still on: `ai-service/.venv/bin/python ai-service/bootstrap.py --check`,
then `scripts/demo.sh` (setup: [SETUP.md](SETUP.md); accounts and details: [DEMO.md](DEMO.md)).
Keep the emergency link the script prints. Open a second, private browser window for step 5.

What to say up front (one sentence): *"Everything you will see runs on this laptop with synthetic data
and local Firebase emulators; nothing is deployed and no real patient data is used."*

| # | Do | Say | If it goes wrong |
|---|---|---|---|
| 1 | Open `http://127.0.0.1:5186/`, scroll the landing page once | The problem: responders cannot reach a patient's critical details when the patient cannot speak. | Reload; the landing page needs no services. |
| 2 | Sign in as `demo.patient@example.test` (password in DEMO.md). Home: drag the 3D anatomy model | The patient keeps one medical profile; Home shows what is ready to share. | If sign-in fails, `Ctrl+C` and rerun `scripts/demo.sh` (fresh, re-seeded state). |
| 3 | Profile → Blood Type card, then Chronic Conditions card | Each part of the profile is edited on its own and saved only after the server confirms it. | — |
| 4 | NFC & Emergency → Manage Visibility: show the per-field switches and the consent tick | Nothing is public until the owner switches a field on, ticks consent and saves. The link uses a random token and can be revoked at any time. | — |
| 5 | In the private window open the printed emergency link | This is what a responder sees: only the shared fields, no login, no photo. | If it shows "unavailable", sharing was turned off: turn it back on in step 4 and save. |
| 6 | Back in the main window: Stop sharing, then reload the private window | Revocation is immediate: the same link now shows "Emergency profile unavailable". | — |
| 7 | AI Assessment: enter age 54, resting systolic BP 130, total cholesterol 246, maximum exercise heart rate 150, Male, Non-anginal pain → Review values → Run demo assessment | A Random Forest research model on the public UCI Heart Disease data. It uses six inputs (age, blood pressure, cholesterol, peak heart rate, sex, chest pain type) and reached 83.6% on held-out records (51 of 61) and 75.6% in cross-validation, below our 85% target. It is informational, never a diagnosis, never shown to responders. | If the result does not appear, the Flask service is down: check `.data/demo/flask.log`; the rest of the demo is unaffected. |
| 8 | My Reports: upload `scripts/demo/sample-report.pdf`, then Review with OCR | Reports stay private to the owner; text is read in the browser and the user confirms every value. | The first OCR run downloads English language data once (needs internet); PDFs with a text layer work offline. |

Do not claim: real NFC card tests (pending on a physical card), production deployment, clinical
validation, load-time or availability figures, or an admin dashboard (not built).
