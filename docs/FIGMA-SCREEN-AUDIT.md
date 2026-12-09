# MedLink website screen audit

**Review date:** 7 December 2026  
**Source:** The 21 local SVG exports in [figma](../figma), matched by board name and dimensions to [Medlink Final](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=7529-29311).

Opened and visually inspected all 21 rendered boards. The inventory contains **158 board-level entries** after unpacking the eight organized desktop groups, plus **34 nested authentication states** under the two historical composites. Entries include full pages, overlays, QA states, maps and component references. The SVGs show visual intent. Prototype transitions, real validation, data ownership, responsive behavior between frames and NFC hardware require interactive testing. Sections that do not exist in these local exports are outside this inventory.

## Priority findings

| Priority | Finding | Acceptance |
|---|---|---|
| High | The assessment, dashboard and public ID designs depict Low, Medium and High risk. The local Random Forest research model predicts a binary historical dataset label and achieved 73.8% on the Cleveland holdout. | Keep the research output private and use the current evidence-based wording. Define validated interpretation and a sharing policy before implementing any risk bands or publishing results. |
| High | Manage Visibility preview shows the sharing switches on in its sample state. New patient profiles are required to start private. Older Manage Access and current Manage Visibility have different field sets. | Select one canonical allowlist. On a fresh account every field begins private. Verify each toggle, save, preview and revoked URL against the public projection. |
| High | The verification design assumes an inbox. The 5188 demo uses an Auth emulator that emits a local test link. | Provide environment-accurate copy and prove real verification and recovery delivery in the hosted environment. |
| High | The clinical input screen specifies age from profile, but the exported onboarding Personal Information screen shows name, gender and address without date of birth. | Decide whether to add an approved date-of-birth field or describe age as a manual input. Never seed the example age in the patient flow. |
| Medium | Desktop sidebar references use Health or AI Assessment. The Reports active variant has no active Reports row. | Adopt the current route labels and verify one active destination across desktop and mobile. |
| Medium | The private-report design shows metadata entry, camera capture, retry dialogs and simulated upload errors. | Treat simulation controls as prototype-only. Verify actual save/edit/remove, retain source evidence, and ensure inconsistent second-step refreshes do not falsely report failed writes. |
| Medium | Setup, dashboard, settings and archive contain overlapping variants and several sample-specific edit/delete screens. | Reuse state-driven components. Confirm the destination, permission, prefilled record and post-save action for each state. |
| Medium | NFC and public emergency states include completed and linked examples. | Do not imply a real tag is linked until copy/write/scan and revocation are validated on representative devices. |

## Where the API comes from

| Screen family | Source in the current project | Release dependency |
|---|---|---|
| Signup, login, verification and password reset | Firebase Authentication SDK via [auth.js](../frontend/src/auth.js) | Hosted email deliverability and environment-specific messaging |
| Profile, dashboard search, settings and private reports | Cloud Firestore and Cloud Storage SDK via [patient-data.js](../frontend/src/patient-data.js). Dashboard shortcut filtering runs in React. | Provision cloud resources and deploy/test owner-only rules. Demo evidence comes from emulators. |
| OCR and assessment | PDF.js and Tesseract.js process reports in the browser. React sends reviewed measurements to `POST /api/assessment` in our own [Flask service](../ai-service/app.py), which serves the trained scikit-learn Random Forest. In the demo Vite forwards requests to loopback port 5187. | Host and authenticate the inference service before wider release. No external AI API key is needed for the current model. |
| NFC and public Emergency Medical ID | The design calls for a revocable HTTPS link served through MedLink. | Implement the allowlisted emergency projection and test rotation, access, dialer and physical card behavior. |

The project is open in Antigravity. It edits the same repo containing these exports and services. Antigravity is the development environment. The MedLink application gets data from the Firebase services and the Flask endpoint listed above.

## Full board inventory

### 00 · MedLink — USER FLOWS & PROTOTYPE MAP

[Local board](<../figma/00 · MedLink — USER FLOWS & PROTOTYPE MAP.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [01 · Patient journey](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25477) | 1860 × 740 | Registration, verification, onboarding and dashboard destinations; verify the returning-user branch and recovery links. |
| [02 · AI assessment & OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25547) | 1860 × 780 | Manual and OCR inputs converge at review; validate missing values, retry and saved results. |
| [03 · NFC & emergency responder](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25613) | 1860 × 780 | Setup, write, test, replace, revoke, read and call paths; add explicit timeout/retry coverage to the test plan. |
| [04 · Medical profile & privacy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25683) | 1860 × 740 | Profile editing and per-field sharing branches; require preview and published fields to agree. |

### 01 · Desktop · Landing & Authentication

[Local board](<../figma/01 · Desktop · Landing & Authentication.svg>) · 5 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Landing Page · NFC-first](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16780) | 1440 × 4216 | NFC-first headline, feature cards, privacy explanation, setup steps and account CTAs; replace example emergency links and validate footer destinations. |
| [Create Account · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17213) | 1440 × 900 | Split brand panel with name, email, password and confirmation; exercise duplicate email, mismatch and submitted loading. |
| [Log In · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17299) | 1440 × 900 | Split login panel with password and recovery link; verify wrong credentials, session restoration and sign-up route. |
| [Verify Email · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17372) | 1440 × 900 | Centered verify/resend page; use emulator-specific copy because local mode does not send real mail. |
| [Forgot Password · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17399) | 1440 × 900 | Email-only recovery form; verify neutral account feedback, expired link and completion. |

### 02A · Desktop · Onboarding / Personal & contacts

[Local board](<../figma/02A · Desktop · Onboarding/Personal & contacts.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Personal Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12981) | 1440 × 900 | Name, gender and address with stepper; decide where date of birth is collected for assessment age. |
| [Contacts · Primary](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13064) | 1440 × 900 | Required primary contact with optional secondary entry; confirm phone and country-code validation. |
| [Contacts · Relationship open](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13155) | 1440 × 900 | Inline relationship options; test option selection, dismissal and keyboard focus. |
| [Contacts · Secondary](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13253) | 1440 × 900 | Two contact cards and optional label; confirm removal and preserve primary contact. |

### 02B · Desktop · Onboarding / Blood & conditions

[Local board](<../figma/02B · Desktop · Onboarding/Blood & conditions.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Blood Type · Empty](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13356) | 1440 × 900 | Blank blood type and condition choices; distinguish unspecified from explicitly unknown. |
| [Blood Type · Picker open](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13448) | 1440 × 900 | Blood-type chips including Unknown; close the picker after selection and preserve keyboard position. |
| [Blood Type · Selected](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13561) | 1440 × 900 | Selected type and change action; preserve saved selection when returning. |
| [Conditions · Selected](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13653) | 1440 × 900 | Selected condition chips; require explicit handling of Other and unselected conditions. |

### 02C · Desktop · Onboarding / Allergies

[Local board](<../figma/02C · Desktop · Onboarding/Allergies.svg>) · 6 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Allergies · Unanswered](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13746) | 1440 × 900 | Unanswered yes/no prompt; block progression until selection. |
| [Allergies · Add details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13821) | 1440 × 900 | Type, name and severity fields and add-another action; support editing and deleting repeated entries. |
| [Allergies · Type picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13919) | 1440 × 900 | Expanded type chips; keep the selected type visible outside the picker. |
| [Allergies · Form incomplete](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14030) | 1440 × 900 | Inline incomplete-form error; associate it with missing fields and focus the first error. |
| [Allergies · Saved example](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14129) | 1440 × 900 | Populated severe allergy example; test save/reload and use severity text beyond color. |
| [Allergies · None](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14227) | 1440 × 900 | Explicit No with notice; retain the distinction from unanswered. |

### 02D · Desktop · Onboarding / Medications

[Local board](<../figma/02D · Desktop · Onboarding/Medications.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Medications · Unanswered](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14305) | 1440 × 900 | Unanswered yes/no prompt; block progression until it is answered. |
| [Medications · Add details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14380) | 1440 × 900 | Name, dose and schedule inputs; require dosage unit where appropriate. |
| [Medications · Unit picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14476) | 1440 × 900 | Expanded dose-unit picker; separate numeric dose and unit in persisted data. |
| [Medications · Schedule picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14583) | 1440 × 900 | Expanded schedule chips; allow a documented choice for schedules outside examples. |

### 02E · Desktop · Onboarding / Additional info

[Local board](<../figma/02E · Desktop · Onboarding/Additional info.svg>) · 5 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Medical Reports · Optional · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14689) | 1440 × 900 | Optional report upload with sample metadata and OCR action; separate uploaded status, metadata review, and continued setup. |
| [Surgical History](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14819) | 1440 × 900 | Surgery yes/no, procedure, date and notes; validate date and clear stale details if switched to No. |
| [Note for Responders](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14907) | 1440 × 900 | Optional responder note with private/share choices; make the private default explicit. |
| [Profile Setup Complete](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14989) | 1440 × 900 | Completion card links to profile, preview and dashboard; clarify the distinction between Open Dashboard and Get Started. |
| [Private document · Sample attachment](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15067) | 520 × 204 | Attachment review dialog; confirm storage remains private and cancel never publishes it. |

### 02F · Desktop · Onboarding / Completion states

[Local board](<../figma/02F · Desktop · Onboarding/Completion states.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Patient Dashboard](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15077) | 1440 × 900 | First-run dashboard shows assessment, emergency card and shortcuts; load real completion and card status. |
| [Emergency Profile · Unavailable](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15236) | 1440 × 900 | Unavailable emergency view, without profile content; verify revoked or invalid links use it. |
| [Emergency contact · Call demo](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15249) | 390 × 190 | Demo call overlay with contact context; confirm native dialing at runtime. |
| [Desktop setup / Dashboard sidebar](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15255) | 252 × 1031 | Standalone sidebar example for the completion flow; verify active destination consistency. |

### 03 · Desktop · Dashboard

[Local board](<../figma/03 · Desktop · Dashboard.svg>) · 3 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Home · Latest Assessment](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11275) | 1682 × 1051 | Latest-assessment and NFC cards plus shortcuts and completion indicator; bind displayed date, counts and status to saved data. |
| [Home · Missing Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11433) | 1682 × 1051 | Missing information prompts user back to the profile; route to the exact missing input where possible. |
| [Home · Assessment Pending](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11582) | 1682 × 1159 | Pending status and recovery action; define duplicate-run behavior and what polling can reveal. |

### 04 · Desktop · Medical Profile & Settings

[Local board](<../figma/04 · Desktop · Medical Profile & Settings.svg>) · 59 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Settings / My Account · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-6869) | 1440 × 900 | Account name and email with save actions; distinguish editable profile fields from credential changes. |
| [Settings / Security · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-6921) | 1440 × 900 | Password, verification and security controls; show actual security status. |
| [Settings / Privacy & Access · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-6992) | 1440 × 900 | Sharing and account deletion actions; separate emergency revocation from account removal. |
| [Settings / Preferences · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7049) | 1440 × 900 | Language and appearance settings with save action; verify Arabic RTL and persisted theme. |
| [Settings / Change password · Overlay](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7098) | 1440 × 900 | Change-password modal; validate current password and support reauthentication or safe recovery. |
| [Settings / Delete account confirmation · Overlay](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7117) | 1440 × 900 | Destructive deletion confirmation; specify profile, attachments and emergency-link impact. |
| [Settings / Sign Out · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7130) | 1440 × 900 | Dedicated sign-out state; clear the session and protect Back navigation. |
| [Settings / Changes saved · Overlay](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7173) | 520 × 208 | Saved confirmation overlay; show it after persistence succeeds. |
| [Settings / Language selection](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7178) | 604 × 104 | English and Arabic selection variants; verify reading order and direction in each mode. |
| [Settings / Appearance selection](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7189) | 1008 × 214 | Light and Dark selection variants; contrast audit required in both. |
| [Settings / Change Password · Alternate screen](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7226) | 1440 × 900 | Alternate full-page password change; choose one canonical behavior with the modal. |
| [Medical Profile / Dashboard · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7272) | 1536 × 1024 | Medical profile overview with completion, category cards and visibility shortcut; use calculated completion. |
| [Medical Profile / Personal Information · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7407) | 1536 × 1024 | Personal-information read view; only show owner data and let the owner edit. |
| [Medical Profile / Edit Personal Information · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7519) | 1536 × 1024 | Personal details edit form; validate and preserve changes after reload. |
| [Medical Profile / Blood Type · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7599) | 1536 × 1024 | Blood type display, picker and save action; make Unknown and field visibility explicit. |
| [Medical Profile / Allergies · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7668) | 1672 × 941 | Allergy list with add, edit and remove affordances; verify empty, loading and mutation failure states. |
| [Medical Profile / Add Allergy · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7786) | 1672 × 941 | New allergy form; validate required inputs and return to the list after saving. |
| [Medical Profile / Edit Allergy / Peanuts · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7835) | 1672 × 941 | Prefilled allergy editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Allergy / Penicillin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7884) | 1672 × 941 | Prefilled allergy editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Allergy / Pollen · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7933) | 1672 × 941 | Prefilled allergy editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Delete Allergy / Peanuts · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7982) | 1672 × 941 | Record-specific allergy removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Allergy / Penicillin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8021) | 1672 × 941 | Record-specific allergy removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Allergy / Pollen · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8060) | 1672 × 941 | Record-specific allergy removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Chronic Conditions · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8100) | 1536 × 1024 | Condition list with add, edit and remove affordances; verify empty, loading and mutation failure states. |
| [Medical Profile / Add Chronic Condition · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8194) | 1536 × 1024 | New condition form; validate required inputs and return to the list after saving. |
| [Medical Profile / Edit Type 2 Diabetes · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8295) | 1536 × 1024 | Prefilled condition editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Hypertension · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8398) | 1536 × 1024 | Prefilled condition editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Delete Type 2 Diabetes · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8501) | 1536 × 1024 | Record-specific condition removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Hypertension · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8590) | 1536 × 1024 | Record-specific condition removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Emergency Contacts · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8680) | 1672 × 941 | Contact list with add, edit and remove affordances; verify empty, loading and mutation failure states. |
| [Medical Profile / Add Emergency Contact · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8900) | 1672 × 941 | New contact form; validate required inputs and return to the list after saving. |
| [Medical Profile / Edit Emergency Contact / Fatma Mohamed · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9120) | 1672 × 941 | Prefilled contact editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Emergency Contact / Omar Hassan · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9208) | 1672 × 941 | Prefilled contact editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Emergency Contact / Nour Ali · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9296) | 1672 × 941 | Prefilled contact editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Delete Emergency Contact / Fatma Mohamed · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9384) | 1672 × 941 | Record-specific contact removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Emergency Contact / Omar Hassan · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9423) | 1672 × 941 | Record-specific contact removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Emergency Contact / Nour Ali · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9462) | 1672 × 941 | Record-specific contact removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Medications · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9502) | 1672 × 941 | Medication list with add, edit and remove affordances; verify empty, loading and mutation failure states. |
| [Medical Profile / Add Medication · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9617) | 1672 × 941 | New medication form; validate required inputs and return to the list after saving. |
| [Medical Profile / Edit Medication / Metformin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9686) | 1672 × 941 | Prefilled medication editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Medication / Lisinopril · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9755) | 1672 × 941 | Prefilled medication editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Edit Medication / Atorvastatin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9824) | 1672 × 941 | Prefilled medication editor; keep the selected record ID stable and verify save, cancel and reload. |
| [Medical Profile / Delete Medication / Metformin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9893) | 1672 × 941 | Record-specific medication removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Medication / Lisinopril · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9931) | 1672 × 941 | Record-specific medication removal confirmation; show the selected record and update the list only after saved deletion. |
| [Medical Profile / Delete Medication / Atorvastatin · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9969) | 1672 × 941 | Record-specific medication removal confirmation; show the selected record and update the list only after saved deletion. |
| [NFC & Emergency](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10008) | 1606 × 979 | Link, status, preview and management entry; avoid fake linked state. |
| [Emergency Profile Preview](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10154) | 1606 × 979 | Owner preview of responder fields; compare with actual shared policy. |
| [Manage Access](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10214) | 1606 × 979 | Manage visible emergency fields; synchronize with newer Manage Visibility frame. |
| [Test NFC Tag](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10263) | 1606 × 979 | Tag scan check with demos; physical result must drive success/failure. |
| [Revoke Link · Confirm](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10309) | 1606 × 979 | Revocation confirmation; ensure it identifies the active URL and requires explicit action. |
| [Emergency Link Revoked](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10350) | 1606 × 979 | Revoked state with next action; old public link must actually fail. |
| [Emergency Link Copied](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10489) | 1606 × 979 | Copied state; show only after clipboard succeeds. |
| [Tag Test · Success](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10633) | 1606 × 979 | Tag test succeeded; verify the scanned URL matches the currently published link. |
| [Tag Test · Could Not Read](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10671) | 1606 × 979 | Tag read failed; provide retry and setup recovery. |
| [Reports / AI Health Risk Assessment · Nov 28, 2026 9:30 AM · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10710) | 1536 × 1024 | Earlier dated assessment report; maintain privacy and model provenance. |
| [Reports / AI Health Risk Assessment · Nov 20, 2026 11:08 AM · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10745) | 1536 × 1024 | Other dated assessment report; confirm history ordering and distinguish removed records. |
| [MedLink / Desktop Sidebar](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10781) | 1730 × 1105 | Sidebar variants expose a Health naming difference versus newer AI Assessment reference. |
| [MedLink / Blood Type Picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11046) | 1730 × 770 | Nine blood-type selection variants; verify Unknown is explicit and address keyboard selection. |
| [NFC / Visibility switch](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11245) | 174 × 83 | On/off visibility switch states; make state readable to assistive technology. |

### 05 · Desktop · AI Assessment & OCR

[Local board](<../figma/05 · Desktop · AI Assessment & OCR.svg>) · 10 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Clinical Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11733) | 1536 × 1024 | Manual/OCR entry and four clinical inputs; source age from an approved profile field or label it as entered; require measured exercise peak HR. |
| [Medical Report Upload · OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11827) | 1536 × 1024 | Drop zone, sample-file action and manual fallback; test wrong format, oversize and interrupted upload. |
| [Review Extracted Data · OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11886) | 1536 × 1024 | Source report and editable candidate values; show page, units, conflict and missing data before confirmation. |
| [Analyzing Your Data](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11984) | 1536 × 1024 | Progress screen plus prototype outcome controls; production status must reflect actual inference and hide simulation controls. |
| [Assessment Result · Low](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12040) | 1536 × 1024 | Low-risk design state; current binary research model cannot support this clinical band. |
| [Assessment Result · Medium](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12134) | 1536 × 1024 | Medium-risk design state; require calibrated and approved mapping before display. |
| [Assessment Details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12227) | 1536 × 1024 | Recorded inputs and analysis explanation; distinguish saved time, model version, and source. |
| [Assessment Unavailable](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12292) | 1536 × 1024 | Failure state with retry and review actions; preserve reviewed values and prevent duplicate jobs. |
| [Review & Assess](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12316) | 1536 × 1024 | Confirmed measurement summary before submit; committing edits should invalidate any prior review confirmation. |
| [Assessment Result · High](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12390) | 1536 × 1024 | High-risk design state; current binary model does not support clinical interpretation or triage. |

### 06 · Desktop · NFC Setup & Replacement

[Local board](<../figma/06 · Desktop · NFC Setup & Replacement.svg>) · 4 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [01 · NFC Setup · Get started · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20964) | 1606 × 979 | Setup prerequisites and URL-only guidance; demo hardware remains outside QA. |
| [02 · NFC Setup · Write emergency URL · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21016) | 1606 × 979 | Write instructions and sample URL; never encode medical data or a hard-coded sample link. |
| [03 · NFC Setup · Link copied · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21062) | 1606 × 979 | Copy confirmation; verify clipboard success before showing it. |
| [04 · NFC Setup · Replace lost card · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21108) | 1606 × 979 | Replacement requires revoking old access first; test old card denial and recovery if replacement fails. |

### 07 · Desktop · Emergency Visibility

[Local board](<../figma/07 · Desktop · Emergency Visibility.svg>) · 3 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Manage Visibility](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12484) | 1536 × 1024 | Per-field switches and a live preview; design sample has switches on, but new profiles must start private. |
| [Patient Preview](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12627) | 1536 × 1024 | Owner read-only preview and responder entry; ensure both use the same authorized projection. |
| [Emergency contact · Call preview](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12708) | 365 × 232 | Contact-call confirmation preview; verify dialer behavior on supported phones. |

### 08 · Desktop · Public Emergency Medical ID

[Local board](<../figma/08 · Desktop · Public Emergency Medical ID.svg>) · 1 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Emergency Medical ID · PRIMARY · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21338) | 1440 × 900 | Identity, risk badge, medical summary, contacts and call CTA. Put severe allergy and contact access first; hide the risk badge unless sharing and clinical policies are approved. |

### 20 · QA · Validation & saved risk states

[Local board](<../figma/20 · QA · Validation & saved risk states.svg>) · 10 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Home · Saved Low Risk · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21628) | 1682 × 1051 | Saved low assessment on desktop home; verify state is derived from the saved record. |
| [Home · Saved Low Risk · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21786) | 402 × 874 | Saved low mobile home; keep the concise summary and show the saved timestamp. |
| [Home · Saved High Risk · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21865) | 1682 × 1051 | Saved high assessment on desktop home; never derive badge solely from color or a demo flag. |
| [Home · Saved High Risk · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22023) | 402 × 874 | Saved high mobile home; verify long labels wrap and history stays consistent. |
| [Clinical Information · Missing values · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22102) | 1536 × 1024 | Desktop inline required values and error summary; focus first invalid value. |
| [Clinical Information · Missing values · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22194) | 402 × 874 | Mobile missing-value state with scrollable form; error must stay reachable above bottom navigation. |
| [Emergency Medical ID · Saved Low · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22254) | 1440 × 900 | Desktop public ID low-risk variant; gated by same visibility/risk policy as the primary view. |
| [Emergency Medical ID · Saved Low · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22383) | 402 × 874 | Mobile public ID low-risk variant; keep urgent fields and call action prominent. |
| [Emergency Medical ID · Saved High · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22542) | 1440 × 900 | Desktop public ID high-risk variant; no emergency publication on the current research model. |
| [Emergency Medical ID · Saved High · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22671) | 402 × 874 | Mobile public ID high-risk variant; confirm text contrast and avoid implying triage urgency. |

### 21 · Private Medical Reports · Desktop

[Local board](<../figma/21 · Private Medical Reports · Desktop.svg>) · 7 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Medical Reports · No attachment · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25734) | 1440 × 900 | Setup variant with no attachment and Continue without file; preserve setup context after cancel. |
| [Medical Reports · Private library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25864) | 1440 × 813 | Populated private library, metadata, OCR and remove; confirm edited metadata persists and no public link exists. |
| [Medical Reports · Private library empty · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25914) | 1440 × 383 | Empty library/upload entry; distinguish empty from failed loading. |
| [Upload successful · Setup · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25964) | 480 × 234 | Setup upload succeeded; review can return to setup at the same step. |
| [Upload failed · Setup · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25971) | 480 × 234 | Setup upload failed; retry should preserve step and no duplicate object. |
| [Upload successful · Library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25978) | 480 × 234 | Library upload succeeded; review should return to the library. |
| [Upload failed · Library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25985) | 480 × 234 | Library upload failed; distinguish terminal format error from retryable transport failure. |

### 21 · Private Medical Reports · Mobile

[Local board](<../figma/21 · Private Medical Reports · Mobile.svg>) · 7 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Medical Reports · No attachment · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25993) | 402 × 459 | Setup variant with no attachment and Continue without file; preserve setup context after cancel. |
| [Medical Reports · Private library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26147) | 402 × 861 | Populated private library, metadata, OCR and remove; confirm edited metadata persists and no public link exists. |
| [Medical Reports · Private library empty · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26195) | 402 × 419 | Empty library/upload entry; distinguish empty from failed loading. |
| [Upload successful · Setup · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26243) | 350 × 252 | Setup upload succeeded; review can return to setup at the same step. |
| [Upload failed · Setup · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26250) | 350 × 252 | Setup upload failed; retry should preserve step and no duplicate object. |
| [Upload successful · Library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26257) | 350 × 252 | Library upload succeeded; review should return to the library. |
| [Upload failed · Library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26264) | 350 × 252 | Library upload failed; distinguish terminal format error from retryable transport failure. |

### 30A · Components · Desktop sidebar

[Local board](<../figma/30A · Components · Desktop sidebar.svg>) · 1 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [MedLink / Desktop Sidebar · Assessment review](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12715) | 1730 × 1105 | Six sidebar states, including a Reports state without a matching visible item; define the production Reports destination and align Health with AI Assessment. |

### 30B · Components · Mobile navigation

[Local board](<../figma/30B · Components · Mobile navigation.svg>) · 5 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [MedLink / Mobile Navigation / Home](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20823) | 402 × 66 | Home selected; verify current-page semantics. |
| [MedLink / Mobile Navigation / Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20851) | 402 × 66 | Profile selected; preserve the active state while editing. |
| [MedLink / Mobile Navigation / AI](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20879) | 402 × 66 | AI selected; align naming with desktop AI Assessment. |
| [MedLink / Mobile Navigation / NFC](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20907) | 402 × 66 | NFC selected; no card access claims before hardware test. |
| [MedLink / Mobile Navigation / Settings](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20935) | 402 × 66 | Settings selected; check selected state contrast and tap targets. |

### 30C · Brand · Logo concepts

[Local board](<../figma/30C · Brand · Logo concepts.svg>) · 1 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [30C · Brand · Logo concepts](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11250) | 1120 × 375 | Connected-care link mark, emergency-access shield, and ML monogram; preserve the chosen production mark and keep other concepts as reference. |

### 90 · Archive · Previous iterations

[Local board](<../figma/90 · Archive · Previous iterations.svg>) · 11 indexed entries

| Figma entry | Size | Review and acceptance focus |
|---|---:|---|
| [Archive · Legacy landing page](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22831) | 1440 × 4326 | Old landing concept and copy; reference only. |
| [Archive · Authentication Screens Design](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23156) | 3128 × 10577 | First archived composite of register, login, verification, reset and error states; retain edge-case evidence without reviving legacy styling. |
| [Archive · Authentication Screens Design](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24133) | 3128 × 10577 | Second archived authentication composite; compare against the first before selecting reusable error copy. |
| [Archive · Legacy mobile home](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25110) | 403 × 874 | Old mobile dashboard; use current dashboard reference for implementation. |
| [Archive · MedLink — Emergency Profile / Mobile draft](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25202) | 812 × 700 | Archived paired available/unavailable mobile public emergency profile; responsive reference only. |
| [Archive · Emergency Profile · Available](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25247) | 1440 × 900 | Archived available profile with medical details; use current shared-field contract. |
| [Archive · Patient Medical ID · Landing example](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25274) | 1440 × 900 | Legacy landing example of patient medical ID; treat sample medical content as synthetic. |
| [Archive · Patient Medical ID](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25301) | 402 × 980 | Earlier mobile medical ID variant; compare information order against current primary design. |
| [Archive · Patient Medical ID · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25378) | 402 × 874 | Earlier 402-pixel ID variant; use current approved mobile ID reference. |
| [Archive · loding](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25458) | 402 × 874 | Legacy loading state; retain loading concept and fix the title typo if reused. |
| [Archive · use NFC](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25468) | 402 × 874 | Legacy NFC usage illustration; consult current setup and test flows. |

## Nested authentication and component references

The two archived auth composites each contain a set of desktop/mobile screens. These states are indexed individually below. They are historical design material.

### Archived authentication composite 1

| Screen or state | Size | Review note |
|---|---:|---|
| [Create account · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23175) | 390 × 1032 | Historical layout reference for this screen. |
| [Create account · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23231) | 1440 × 1032 | Historical layout reference for this screen. |
| [Duplicate email](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23353) | 1440 × 932 | Duplicate account feedback and return to login. |
| [Registration validation](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23450) | 1440 × 932 | Field-level validation reference. |
| [Log in · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23545) | 1440 × 932 | Historical layout reference for this screen. |
| [Log in · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23621) | 390 × 876 | Historical layout reference for this screen. |
| [Incorrect credentials](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23664) | 1440 × 932 | Generic wrong-credential feedback. |
| [Verify email · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23754) | 1440 × 932 | Historical layout reference for this screen. |
| [Resend disabled · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23784) | 1440 × 932 | Disabled resend cooldown reference. |
| [Verify email · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23814) | 390 × 876 | Historical layout reference for this screen. |
| [Resend disabled · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23844) | 390 × 876 | Disabled resend cooldown reference. |
| [Password recovery · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23880) | 1440 × 932 | Historical layout reference for this screen. |
| [Recovery confirmation · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23909) | 1440 × 932 | Reset-request acknowledgement state. |
| [Password recovery · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23933) | 390 × 876 | Historical layout reference for this screen. |
| [Recovery confirmation · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23962) | 390 × 876 | Reset-request acknowledgement state. |
| [Unverified login · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23992) | 1440 × 932 | Verification gate directs user to mailbox or resend. |
| [Unverified login · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24079) | 390 × 876 | Verification gate directs user to mailbox or resend. |

### Archived authentication composite 2

| Screen or state | Size | Review note |
|---|---:|---|
| [Create account · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24152) | 390 × 785 | Historical layout reference for this screen. |
| [Create account · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24208) | 1440 × 887 | Historical layout reference for this screen. |
| [Duplicate email](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24330) | 1440 × 835 | Duplicate account feedback and return to login. |
| [Registration validation](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24427) | 1440 × 789 | Field-level validation reference. |
| [Log in · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24522) | 1440 × 619 | Historical layout reference for this screen. |
| [Log in · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24598) | 390 × 615 | Historical layout reference for this screen. |
| [Incorrect credentials](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24641) | 1440 × 696 | Generic wrong-credential feedback. |
| [Verify email · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24731) | 1440 × 661 | Historical layout reference for this screen. |
| [Resend disabled · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24761) | 1440 × 661 | Disabled resend cooldown reference. |
| [Verify email · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24791) | 390 × 569 | Historical layout reference for this screen. |
| [Resend disabled · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24821) | 390 × 569 | Disabled resend cooldown reference. |
| [Password recovery · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24857) | 1440 × 581 | Historical layout reference for this screen. |
| [Recovery confirmation · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24886) | 1440 × 477 | Reset-request acknowledgement state. |
| [Password recovery · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24910) | 390 × 493 | Historical layout reference for this screen. |
| [Recovery confirmation · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24939) | 390 × 389 | Reset-request acknowledgement state. |
| [Unverified login · desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24969) | 1440 × 719 | Verification gate directs user to mailbox or resend. |
| [Unverified login · mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25056) | 390 × 738 | Verification gate directs user to mailbox or resend. |

### Component details within reference boards

- Desktop sidebar in 30A includes Home, AI Assessment, Medical Profile, NFC & Emergency, Reports and Settings. The nested 04 variant set uses Health for the corresponding assessment destination.
- Desktop Settings selection components cover English and Arabic as well as Light and Dark. The blood-type picker covers A+, A−, B+, B−, AB+, AB−, O+, O− and Unknown. The visibility switch has On and Off states.
- The archived emergency mobile draft shows both available and unavailable states within one exported frame. The brand board contains the connected-care mark, shield and monogram.

## Source and verification follow-through

Use the [PRD](PRD.md) for current product requirements, the [QA report](09-Testing/DEMO-QA.md) for executed browser evidence and open implementation gaps, and the [model evaluation](../ai-service/evaluation.json) for measured performance. Visual inspection of an export does not establish that buttons, links and persisted data work in the browser.
