# Architecture and proposed contracts

Report §3.3.1 specifies React.js, Tailwind CSS, JavaScript ES6+, Firebase Authentication, Firestore and Hosting. Python 3, pandas, NumPy and scikit-learn train a Random Forest on the Kaggle Heart Disease Dataset. Flask serves the trusted Pickle artifact on Railway or Render. Development uses Node/npm, Git/GitHub, Postman and NFC Tools. NTAG215 stores an NDEF URI.

Patient browser → Firebase Auth → private profile and draft. On assessment, browser → authenticated Flask POST → validated inference → versioned saved assessment. An explicitly approved subset is projected for emergency reads. Tag → Firebase-hosted responder page → active projection. The responder path has no Flask dependency.

Proposed POST /assessments/infer takes a Firebase ID token, profile revision, model schema version and confirmed features with defined units. Validate identity, schema and plausible ranges. Return risk level, model version and assessment time. Use 401 for expired sessions, 422 for invalid input and a retryable unavailable response on model failure. Save only against the matching profile revision. Select a trusted writer before exposing results publicly.

Supporting tools for approval: Vite and React Router for builds and routes, React Hook Form and Zod for validated forms, Firebase Storage for private files, Tesseract.js or Tesseract for OCR, Vitest/Testing Library and Playwright for tests, ESLint/Prettier and GitHub Actions for CI. Markdown supports Obsidian today. Evaluate each against the selected codebase before adding dependencies.
