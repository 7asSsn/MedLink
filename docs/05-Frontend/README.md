# Frontend plan and frame inventory

[Canonical product page](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=7529-29311). The inventory preserves section membership and reference dimensions, including QA, archive and component material. Routes are proposed groupings. Implement feature slices in roadmap order. Pair states by purpose and section, allowing mobile steps to split across screens. Verify ambiguous route assignments and each interaction before implementation.

| Flow | Shared UI | Data and acceptance |
|---|---|---|
| Auth/setup | Input, Choice, Step, Button | Auth session and owner draft. Restore progress, announce validation, support skip/back. |
| Dashboard/profile | Medical Card, Status Badge, Dialog | Owner profile and latest result. Test empty, pending, edit/save, recovery. |
| Reports/assessment | Report Upload, Input, Progress, Alert | Private report and confirmed candidates. Recover from failed extraction, preserve units, save dated result. |
| NFC/visibility/settings | Step, Toggle, Dialog | Card state and allowlist. Verify revoke, replacement, theme and withdrawn fields. |
| Public ID | Medical Card, Badge, call link | Authorized projection. Show unavailable state safely and open dialer. |

Build tokens and shared shells first, then each vertical slice with its data boundary and tests. Translate Auto Layout into flex/grid and test intermediate widths. No application screen is implemented in this workspace. Verify keyboard and visual acceptance per frame. Inventory covers direct section children, not an interactive click-through.

| Section / flow | Screen or reference | Dimensions | Proposed route/group |
|---|---|---|---|
| 04 · Desktop · Medical Profile & Settings | [Settings · Organized review copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-6868) | 6110 × 3260 | /settings |
| 04 · Desktop · Medical Profile & Settings | [Medical Profile · Overview and personal details · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7271) | 6544 × 1184 | /profile or /settings |
| 04 · Desktop · Medical Profile & Settings | [Medical Profile · Allergies · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-7667) | 7088 × 2122 | /profile or /settings |
| 04 · Desktop · Medical Profile & Settings | [Medical Profile · Chronic Conditions · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8099) | 6544 × 2288 | /profile or /settings |
| 04 · Desktop · Medical Profile & Settings | [Medical Profile · Emergency Contacts · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-8679) | 7088 × 2122 | /profile or /settings |
| 04 · Desktop · Medical Profile & Settings | [Medical Profile · Medications · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-9501) | 7088 × 2122 | /profile or /settings |
| 04 · Desktop · Medical Profile & Settings | [NFC & Emergency · Prototype · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10007) | 5138 × 3353 | /nfc |
| 04 · Desktop · Medical Profile & Settings | [MedLink · Review components · Organized copy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-10780) | 5510 × 1265 | /profile or /settings |
| 30C · Brand · Logo concepts | [30C · Brand · Logo concepts](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11250) | 1120 × 375 | Reference |
| 03 · Desktop · Dashboard | [Home · Latest Assessment](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11275) | 1682 × 1051 | /dashboard |
| 03 · Desktop · Dashboard | [Home · Missing Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11433) | 1682 × 1051 | /dashboard |
| 03 · Desktop · Dashboard | [Home · Assessment Pending](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11582) | 1682 × 1159 | /dashboard |
| 05 · Desktop · AI Assessment & OCR | [Clinical Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11733) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Medical Report Upload · OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11827) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Review Extracted Data · OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11886) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Analyzing Your Data](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-11984) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Assessment Result · Low](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12040) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Assessment Result · Medium](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12134) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Assessment Details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12227) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Assessment Unavailable](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12292) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Review & Assess](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12316) | 1536 × 1024 | /assessment |
| 05 · Desktop · AI Assessment & OCR | [Assessment Result · High](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12390) | 1536 × 1024 | /assessment |
| 07 · Desktop · Emergency Visibility | [Manage Visibility](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12484) | 1536 × 1024 | /settings/visibility |
| 07 · Desktop · Emergency Visibility | [Patient Preview](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12627) | 1536 × 1024 | /settings/visibility |
| 07 · Desktop · Emergency Visibility | [Emergency contact · Call preview](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12708) | 365 × 232 | /settings/visibility |
| 30A · Components · Desktop sidebar | [MedLink / Desktop Sidebar · Assessment review](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12715) | 1730 × 1105 | Reference |
| 02A · Desktop · Onboarding / Personal & contacts | [Personal Information](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-12981) | 1440 × 900 | Auth/setup flow |
| 02A · Desktop · Onboarding / Personal & contacts | [Contacts · Primary](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13064) | 1440 × 900 | Auth/setup flow |
| 02A · Desktop · Onboarding / Personal & contacts | [Contacts · Relationship open](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13155) | 1440 × 900 | Auth/setup flow |
| 02A · Desktop · Onboarding / Personal & contacts | [Contacts · Secondary](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13253) | 1440 × 900 | Auth/setup flow |
| 02B · Desktop · Onboarding / Blood & conditions | [Blood Type · Empty](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13356) | 1440 × 900 | Auth/setup flow |
| 02B · Desktop · Onboarding / Blood & conditions | [Blood Type · Picker open](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13448) | 1440 × 900 | Auth/setup flow |
| 02B · Desktop · Onboarding / Blood & conditions | [Blood Type · Selected](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13561) | 1440 × 900 | Auth/setup flow |
| 02B · Desktop · Onboarding / Blood & conditions | [Conditions · Selected](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13653) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · Unanswered](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13746) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · Add details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13821) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · Type picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-13919) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · Form incomplete](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14030) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · Saved example](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14129) | 1440 × 900 | Auth/setup flow |
| 02C · Desktop · Onboarding / Allergies | [Allergies · None](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14227) | 1440 × 900 | Auth/setup flow |
| 02D · Desktop · Onboarding / Medications | [Medications · Unanswered](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14305) | 1440 × 900 | Auth/setup flow |
| 02D · Desktop · Onboarding / Medications | [Medications · Add details](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14380) | 1440 × 900 | Auth/setup flow |
| 02D · Desktop · Onboarding / Medications | [Medications · Unit picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14476) | 1440 × 900 | Auth/setup flow |
| 02D · Desktop · Onboarding / Medications | [Medications · Schedule picker](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14583) | 1440 × 900 | Auth/setup flow |
| 02E · Desktop · Onboarding / Additional info | [Medical Reports · Optional · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14689) | 1440 × 900 | /reports |
| 02E · Desktop · Onboarding / Additional info | [Surgical History](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14819) | 1440 × 900 | Auth/setup flow |
| 02E · Desktop · Onboarding / Additional info | [Note for Responders](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14907) | 1440 × 900 | Auth/setup flow |
| 02E · Desktop · Onboarding / Additional info | [Profile Setup Complete](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-14989) | 1440 × 900 | Auth/setup flow |
| 02E · Desktop · Onboarding / Additional info | [Private document · Sample attachment](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15067) | 520 × 204 | Auth/setup flow |
| 02F · Desktop · Onboarding / Completion states | [Patient Dashboard](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15077) | 1440 × 900 | Auth/setup flow |
| 02F · Desktop · Onboarding / Completion states | [Emergency Profile · Unavailable](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15236) | 1440 × 900 | Auth/setup flow |
| 02F · Desktop · Onboarding / Completion states | [Emergency contact · Call demo](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15249) | 390 × 190 | Auth/setup flow |
| 02F · Desktop · Onboarding / Completion states | [Desktop setup / Dashboard sidebar](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15255) | 252 × 1031 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [sign in](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15300) | 402 × 874 | /login |
| 11 · Mobile · Authentication & Onboarding | [start profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15336) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Emergency Contacts 1](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15345) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Emergency Contacts 7](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15391) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Emergency Contacts 6](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15438) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [sign up](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15497) | 402 × 945 | /register |
| 11 · Mobile · Authentication & Onboarding | [Personal Information ](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15524) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15561) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15615) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15666) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15717) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15782) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Allergies 1](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15816) | 402 × 1078 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Allergies 40](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15880) | 402 × 900 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [start 1](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15948) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [start 2](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15960) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [start 3](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15969) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Allergies 3](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-15979) | 402 × 920 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Allergies 39](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16055) | 402 × 920 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16131) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medications](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16165) | 402 × 926 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medications](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16240) | 402 × 910 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medications](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16327) | 402 × 910 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16414) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Reports · Optional · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16448) | 402 × 901 | /reports |
| 11 · Mobile · Authentication & Onboarding | [Surgical History](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16602) | 402 × 907 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [NFC Setup · Onboarding entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16680) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [welcome page](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16707) | 402 × 874 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Medical Profile — Note for Responders / Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16741) | 402 × 748 | Auth/setup flow |
| 11 · Mobile · Authentication & Onboarding | [Verify Email · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16770) | 402 × 874 | Auth/setup flow |
| 01 · Desktop · Landing & Authentication | [Landing Page · NFC-first](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-16780) | 1440 × 4216 | / |
| 01 · Desktop · Landing & Authentication | [Create Account · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17213) | 1440 × 900 | Auth/setup flow |
| 01 · Desktop · Landing & Authentication | [Log In · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17299) | 1440 × 900 | Auth/setup flow |
| 01 · Desktop · Landing & Authentication | [Verify Email · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17372) | 1440 × 900 | Auth/setup flow |
| 01 · Desktop · Landing & Authentication | [Forgot Password · Desktop entry](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17399) | 1440 × 900 | Auth/setup flow |
| 19 · Mobile · Settings | [Settings / My Account · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17426) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Security · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17493) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Privacy & Access · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17571) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Preferences · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17639) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Change password · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17702) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Delete account confirmation · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17734) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Sign Out · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17764) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Changes saved · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17786) | 402 × 874 | /settings |
| 19 · Mobile · Settings | [Settings / Change Password · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17808) | 402 × 874 | /settings |
| 13A · Mobile · Medical Profile / Overview | [Medical Profile / Dashboard · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17841) | 402 × 874 | /profile or /settings |
| 13A · Mobile · Medical Profile / Overview | [Medical Profile / Personal Information · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17927) | 402 × 874 | /profile or /settings |
| 13A · Mobile · Medical Profile / Overview | [Medical Profile / Edit Personal Information · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-17977) | 402 × 874 | /profile or /settings |
| 13A · Mobile · Medical Profile / Overview | [Medical Profile / Blood Type · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18021) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Allergies · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18073) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Add Allergy · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18168) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Edit Allergy / Peanuts · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18204) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Edit Allergy / Penicillin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18240) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Edit Allergy / Pollen · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18276) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Delete Allergy / Peanuts · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18312) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Delete Allergy / Penicillin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18341) | 402 × 874 | /profile or /settings |
| 13B · Mobile · Medical Profile / Allergies | [Medical Profile / Delete Allergy / Pollen · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18370) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Chronic Conditions · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18400) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Add Chronic Condition · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18468) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Edit Type 2 Diabetes · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18506) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Edit Hypertension · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18544) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Delete Type 2 Diabetes · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18582) | 402 × 874 | /profile or /settings |
| 13C · Mobile · Medical Profile / Conditions | [Medical Profile / Delete Hypertension · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18611) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Emergency Contacts · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18641) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Add Emergency Contact · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18735) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Edit Emergency Contact / Fatma Mohamed · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18775) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Edit Emergency Contact / Omar Hassan · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18815) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Edit Emergency Contact / Nour Ali · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18855) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Delete Emergency Contact / Fatma Mohamed · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18895) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Delete Emergency Contact / Omar Hassan · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18924) | 402 × 874 | /profile or /settings |
| 13D · Mobile · Medical Profile / Contacts | [Medical Profile / Delete Emergency Contact / Nour Ali · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18953) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Medications · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-18983) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Add Medication · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19075) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Edit Medication / Metformin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19112) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Edit Medication / Lisinopril · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19149) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Edit Medication / Atorvastatin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19186) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Delete Medication / Metformin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19223) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Delete Medication / Lisinopril · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19252) | 402 × 874 | /profile or /settings |
| 13E · Mobile · Medical Profile / Medications | [Medical Profile / Delete Medication / Atorvastatin · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19281) | 402 × 874 | /profile or /settings |
| 15 · Mobile · NFC Management | [NFC & Emergency · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19311) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Emergency Profile Preview · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19380) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Manage Access · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19456) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Test NFC Tag · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19570) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Revoke Link · Confirm · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19615) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Emergency Link Revoked · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19642) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Emergency Link Copied · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19700) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Tag Test · Success · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19766) | 402 × 874 | /nfc |
| 15 · Mobile · NFC Management | [Tag Test · Could Not Read · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19791) | 402 × 874 | /nfc |
| 12 · Mobile · Dashboard | [Home · Latest Assessment · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19818) | 402 × 874 | /dashboard |
| 12 · Mobile · Dashboard | [Home · Missing Information · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19897) | 402 × 874 | /dashboard |
| 12 · Mobile · Dashboard | [Home · Assessment Pending · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-19976) | 402 × 874 | /dashboard |
| 14 · Mobile · AI Assessment & OCR | [Clinical Information · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20056) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Medical Report Upload · OCR · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20118) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Review Extracted Data · OCR · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20171) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Analyzing Your Data · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20232) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Assessment Result · Low · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20278) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Assessment Result · Medium · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20342) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Assessment Details · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20405) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Assessment Unavailable · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20464) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Review & Assess · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20489) | 402 × 874 | /assessment |
| 14 · Mobile · AI Assessment & OCR | [Assessment Result · High · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20544) | 402 × 874 | /assessment |
| 17 · Mobile · Emergency Visibility | [Manage Visibility · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20608) | 402 × 874 | /settings/visibility |
| 17 · Mobile · Emergency Visibility | [Patient Preview · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20722) | 402 × 874 | /settings/visibility |
| 17 · Mobile · Emergency Visibility | [Emergency contact · Call preview · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20798) | 402 × 874 | /settings/visibility |
| 30B · Components · Mobile navigation | [MedLink / Mobile Navigation / Home](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20823) | 402 × 66 | Reference |
| 30B · Components · Mobile navigation | [MedLink / Mobile Navigation / Profile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20851) | 402 × 66 | Reference |
| 30B · Components · Mobile navigation | [MedLink / Mobile Navigation / AI](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20879) | 402 × 66 | Reference |
| 30B · Components · Mobile navigation | [MedLink / Mobile Navigation / NFC](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20907) | 402 × 66 | Reference |
| 30B · Components · Mobile navigation | [MedLink / Mobile Navigation / Settings](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20935) | 402 × 66 | Reference |
| 06 · Desktop · NFC Setup & Replacement | [01 · NFC Setup · Get started · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-20964) | 1606 × 979 | /nfc |
| 06 · Desktop · NFC Setup & Replacement | [02 · NFC Setup · Write emergency URL · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21016) | 1606 × 979 | /nfc |
| 06 · Desktop · NFC Setup & Replacement | [03 · NFC Setup · Link copied · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21062) | 1606 × 979 | /nfc |
| 06 · Desktop · NFC Setup & Replacement | [04 · NFC Setup · Replace lost card · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21108) | 1606 × 979 | /nfc |
| 16 · Mobile · NFC Setup & Replacement | [01 · NFC Setup · Get started · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21155) | 402 × 874 | /nfc |
| 16 · Mobile · NFC Setup & Replacement | [02 · NFC Setup · Write emergency URL · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21202) | 402 × 874 | /nfc |
| 16 · Mobile · NFC Setup & Replacement | [03 · NFC Setup · Link copied · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21247) | 402 × 874 | /nfc |
| 16 · Mobile · NFC Setup & Replacement | [04 · NFC Setup · Replace lost card · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21292) | 402 × 874 | /nfc |
| 08 · Desktop · Public Emergency Medical ID | [Emergency Medical ID · PRIMARY · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21338) | 1440 × 900 | /e/:token |
| 18 · Mobile · Public Emergency Medical ID | [Emergency Medical ID · PRIMARY · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21468) | 402 × 874 | /e/:token |
| 20 · QA · Validation & saved risk states | [Home · Saved Low Risk · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21628) | 1682 × 1051 | /dashboard |
| 20 · QA · Validation & saved risk states | [Home · Saved Low Risk · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21786) | 402 × 874 | /dashboard |
| 20 · QA · Validation & saved risk states | [Home · Saved High Risk · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-21865) | 1682 × 1051 | /dashboard |
| 20 · QA · Validation & saved risk states | [Home · Saved High Risk · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22023) | 402 × 874 | /dashboard |
| 20 · QA · Validation & saved risk states | [Clinical Information · Missing values · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22102) | 1536 × 1024 | /dashboard |
| 20 · QA · Validation & saved risk states | [Clinical Information · Missing values · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22194) | 402 × 874 | /dashboard |
| 20 · QA · Validation & saved risk states | [Emergency Medical ID · Saved Low · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22254) | 1440 × 900 | /dashboard |
| 20 · QA · Validation & saved risk states | [Emergency Medical ID · Saved Low · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22383) | 402 × 874 | /dashboard |
| 20 · QA · Validation & saved risk states | [Emergency Medical ID · Saved High · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22542) | 1440 × 900 | /dashboard |
| 20 · QA · Validation & saved risk states | [Emergency Medical ID · Saved High · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22671) | 402 × 874 | /dashboard |
| 90 · Archive · Previous iterations | [Archive · Legacy landing page](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-22831) | 1440 × 4326 | Reference |
| 90 · Archive · Previous iterations | [Archive · Authentication Screens Design](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-23156) | 3128 × 10577 | Reference |
| 90 · Archive · Previous iterations | [Archive · Authentication Screens Design](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-24133) | 3128 × 10577 | Reference |
| 90 · Archive · Previous iterations | [Archive · Legacy mobile home](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25110) | 403 × 874 | Reference |
| 90 · Archive · Previous iterations | [Archive · MedLink — Emergency Profile / Mobile draft](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25202) | 812 × 700 | Reference |
| 90 · Archive · Previous iterations | [Archive · Emergency Profile · Available](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25247) | 1440 × 900 | Reference |
| 90 · Archive · Previous iterations | [Archive · Patient Medical ID · Landing example](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25274) | 1440 × 900 | Reference |
| 90 · Archive · Previous iterations | [Archive · Patient Medical ID](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25301) | 402 × 980 | Reference |
| 90 · Archive · Previous iterations | [Archive · Patient Medical ID · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25378) | 402 × 874 | Reference |
| 90 · Archive · Previous iterations | [Archive · loding](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25458) | 402 × 874 | Reference |
| 90 · Archive · Previous iterations | [Archive · use NFC](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25468) | 402 × 874 | Reference |
| 00 · MedLink — USER FLOWS & PROTOTYPE MAP | [01 · Patient journey](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25477) | 1860 × 740 | Reference |
| 00 · MedLink — USER FLOWS & PROTOTYPE MAP | [02 · AI assessment & OCR](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25547) | 1860 × 780 | Reference |
| 00 · MedLink — USER FLOWS & PROTOTYPE MAP | [03 · NFC & emergency responder](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25613) | 1860 × 780 | Reference |
| 00 · MedLink — USER FLOWS & PROTOTYPE MAP | [04 · Medical profile & privacy](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25683) | 1860 × 740 | Reference |
| 21 · Private Medical Reports · Desktop | [Medical Reports · No attachment · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25734) | 1440 × 900 | /reports |
| 21 · Private Medical Reports · Desktop | [Medical Reports · Private library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25864) | 1440 × 813 | /reports |
| 21 · Private Medical Reports · Desktop | [Medical Reports · Private library empty · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25914) | 1440 × 383 | /reports |
| 21 · Private Medical Reports · Desktop | [Upload successful · Setup · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25964) | 480 × 234 | /reports |
| 21 · Private Medical Reports · Desktop | [Upload failed · Setup · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25971) | 480 × 234 | /reports |
| 21 · Private Medical Reports · Desktop | [Upload successful · Library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25978) | 480 × 234 | /reports |
| 21 · Private Medical Reports · Desktop | [Upload failed · Library · Desktop](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25985) | 480 × 234 | /reports |
| 21 · Private Medical Reports · Mobile | [Medical Reports · No attachment · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-25993) | 402 × 459 | /reports |
| 21 · Private Medical Reports · Mobile | [Medical Reports · Private library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26147) | 402 × 861 | /reports |
| 21 · Private Medical Reports · Mobile | [Medical Reports · Private library empty · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26195) | 402 × 419 | /reports |
| 21 · Private Medical Reports · Mobile | [Upload successful · Setup · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26243) | 350 × 252 | /reports |
| 21 · Private Medical Reports · Mobile | [Upload failed · Setup · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26250) | 350 × 252 | /reports |
| 21 · Private Medical Reports · Mobile | [Upload successful · Library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26257) | 350 × 252 | /reports |
| 21 · Private Medical Reports · Mobile | [Upload failed · Library · Mobile](https://www.figma.com/design/bnHMWyz1fUtDQ3hZLlS80w/Medlink-Final?node-id=9006-26264) | 350 × 252 | /reports |

### Desktop Home implementation reference

Home / Latest Assessment (9006:11275) uses vertical Auto Layout and Inter. Its configured navigation includes Health (9006:11733), Medical Profile (9006:7272), NFC (9006:10008), Settings (9006:6869), emergency preview (9006:21338) and direct blood type, allergies, medications and contacts shortcuts. Resolve the destination by ID before assigning a browser route.

### Phase 2 emergency visibility screens

Manage Visibility (`/account?view=visibility`) and Emergency Profile Preview (`/account?view=preview`) are implemented in `frontend/src/emergency-visibility.jsx` from "Medlink-Final" nodes 9006:12484 and 9006:12627 (desktop) and 9059:38919 and 9059:39033 (mobile). Approved requirements override the frames: no AI Heart Risk row, switches off by default, added consent, Stop sharing and draft/published states, and IBM Plex instead of Inter. Details are in the [session log](../11-Session-Logs/README.md).

## Phase 2 design pass · 2026-12-10

- Status summary card at top: Sharing off / Sharing on with link active, field count and publish time / out of date / unavailable / saving. Stop sharing moves into the status card, away from Save; feedback sits beside actions.
- Shorter consent block with the checkbox first. "Kept private" card on Preview; sentence-case headings on these screens; single-column layouts at tablet 768 and 1024 px.
- Stalled-write recovery panel after 45 s: Check status reports only reachability and "not confirmed yet", never an outcome; Reload page is offered. Leave-page guard uses beforeunload and an in-app dialog. Dialogs are centred.
- Preview badge copy is split into six truthful states. Off switch contrast fixed to 3.59:1.
- Not fixed, recorded for follow-up: global title-case heading rule; star-border animation on every button; dashboard and patient pages use local colours instead of tokens; sidebar "NFC & Emergency" wraps at 768–1024 px; card radii vary 20/24/30 px; Tailwind reset removes native dialog centring app-wide.

## Phase 3 Emergency Medical ID

Implemented in `frontend/src/medical-id.jsx` from Figma nodes 9006:21338 (desktop), 9059:39317 (mobile) and 9006:15236 (unavailable). Justified deviations: no patient photo (not in the allowlist); no AI risk card (assessment never public); name shown only if shared; one call button per shared contact; responder note card; "Demo" wording removed; blood type as a compact row on phones and a stretched tile on desktop; language switch added. Details: [session log](../11-Session-Logs/README.md).

## Phase 4 NFC and Emergency screen · 2026-12-11

Implemented in `frontend/src/nfc-screen.jsx` and `nfc-screen.css`, with logic in `frontend/src/nfc.js`. Figma nodes: 9006:10008 (NFC & Emergency), 9006:20964, 9006:21016, 9006:21062 and 9006:21108 (NFC setup steps), 9006:10263, 9006:10633 and 9006:10671.

Deviations from the frames, with reasons:
- Inline cards instead of separate setup screens, so the owner sees status and next action on one page.
- Two-column layout, as implemented. Mobile layout was checked in phone-sized browsers only.
- "Link matches" instead of "Verified" for the post-scan check. A scan proves only that the tag holds the same URL, not that the reader is the patient.
- QR fallback hidden by default behind "Show QR code" (owner decision 2026-12-11).

Copy and link: the link is masked by default; Copy confirms only after the clipboard succeeds. No write, scan, revoke or replace outcome is shown before server acknowledgement. Verified in simulation and phone-sized browsers only; physical card testing is pending hardware. See the [NFC lifecycle](../08-NFC/README.md) and the [testing record](../09-Testing/README.md).
