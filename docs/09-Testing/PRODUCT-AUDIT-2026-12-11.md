# Product audit, 2026-12-11

Scope: one systematic walkthrough of the emulator-backed app (synthetic data) at 1440 and 402 px, with 320, 768 and 1024 px spot checks and the Arabic responder page. Checklist: AGENTS.md "Definition of done and product principles". Evidence screenshots are in the session scratchpad `shots/pq/` (`before-*`, `after-*`) and `shots/pq/audit/` (walkthrough). Priorities: P0 safety/privacy/integrity, P1 broken or misleading core flow, P2 incomplete or inconsistent behaviour, P3 polish.

Screens walked: landing, register, login (including failed login), forgot password, onboarding steps 1 to 7 plus finish, dashboard, Medical Profile, Medical Reports, AI assessment form, NFC and Emergency, Manage Visibility, Preview, Emergency Medical ID (English and Arabic, invalid link), Settings, unknown route.

No P0 found. Nothing in this pass touched rules, the emergency contract, consent semantics, AI logic or auth.

| ID | Screen | Finding | Pri | Evidence | Status |
|---|---|---|---|---|---|
| A-01 | Onboarding: Blood Type | The 9 options were hidden behind one button labelled with the current value and no dropdown cue, so only "A+" looked available. | P1 | before-blood-1440/402.png | Fixed: visible single-choice chips (8 types plus "I don't know"), selected state with check mark, Clear |
| A-02 | Blood type everywhere | "Not recorded" and an explicit "Unknown" were both shown as "Unknown" (dashboard, card, profile). | P1 | before-blood-*.png | Fixed: "Not recorded" vs "Unknown" on dashboard, Medical Profile, step status line; responder page unchanged ("Unknown" only when chosen) |
| A-03 | Onboarding: Conditions | "Other" collected no description; no "No known conditions" or "Not sure"; contradictory states possible; not validated. | P1 | before-blood-*.png, after-blood-filled-*.png | Fixed: explicit answer, multi-select, described Other (1-60 chars, trimmed, case-insensitive de-duplication, max 7 total, several custom entries), restore after reload, emergency mapping to `{name:'Other', detail}` |
| A-04 | Dashboard and Profile | Allergies/Medications showed "0" for both "answered No" and "never answered". | P1 | audit/dash-m.png | Fixed: "None known" / "Not recorded" / count |
| A-05 | Medical Profile | Cards for Allergies, Medications and Conditions did not show what is saved; "date of birth" copy for a field that does not exist. | P2 | audit/profile-d.png | Fixed: saved-value line on Blood, Conditions, Allergies, Medications; copy corrected |
| A-06 | Login (mobile) | "Forgot password?" was hidden below 720 px, so mobile users could not reach reset. | P1 | audit/login-m.png, after-login-402.png | Fixed |
| A-07 | Onboarding: Personal Information | "Back" on step 1 silently signed the user out. | P2 | audit/onb0-m.png | Fixed: labelled "Log out" only on setup step 1; edit mode keeps "Back" (tested) |
| A-08 | Onboarding: all text fields | No length limits matching the emergency contract (full name 100, contact name 60, allergy/medication name 60, dose 40, schedule 60, relationship 40, note 500); the failure surfaced later as "cannot be shared". | P2 | n/a | Fixed: `maxLength` on those fields |
| A-09 | Onboarding: Note for Responders | Single-row textarea looking like an input, no limit or counter, and "Emergency visibility · Keep private" read like a setting but was static text. | P2 | audit/onb7-d.png | Fixed: 5 rows, 500 limit, counter, text states it is private until switched on in Manage Visibility |
| A-10 | Onboarding: Allergies/Medications | "Choose Yes or No to continue." stayed on screen after answering. | P2 | audit/onb3-yes-d.png | Fixed |
| A-11 | Medical Profile | Notification bell showed an unread dot while the panel always says "No notifications". | P2 | audit/profile-d.png | Fixed: dot-free copy of the icon (original asset untouched) |
| A-12 | Settings: Preferences | Tab only said "unavailable in this demo". | P3 | audit/settings-d.png | Fixed: honest copy; tab kept |
| A-13 | Mobile login copy | "Dont have any account?" | P3 | audit/login-m.png | Fixed |
| B-01 | Onboarding: Medications | Dosage and schedule are free text; no medication search, no duplicate detection, no OCR-to-entry suggestion. | P2 | audit/onb4-yes-d.png | Backlog (medication catalog workstream) |
| B-02 | Onboarding: Allergies | No duplicate detection (same allergy twice) and no way to remove the first entry other than choosing "No". | P3 | audit/onb3-yes-d.png | Backlog |
| B-03 | Dashboard | Greeting is always "Good Morning". | P3 | audit/dash-d.png | Backlog (tests assert the text) |
| B-04 | Login | Failed-login message is plain text under the form with no error styling or `role="alert"`. | P3 | audit/login-error-m.png | Backlog |
| B-05 | Unknown routes | Any unknown path renders the app/dashboard; there is no 404 page. | P3 | audit/404-m.png | Backlog |
| B-06 | Emergency contacts | Country defaults to Egypt (+20) without the user choosing it. | P3 | audit/onb1-empty-d.png | Backlog (needs owner decision on default) |
| B-07 | Settings | "Save changes" is always enabled (no dirty state); no account deletion or data export. | P3 | audit/settings-d.png | Backlog (deletion and export need owner approval) |
| B-08 | AI assessment | The emergency-help notice is plain body text above the form; consider a distinct notice container. | P3 | audit/assess-m.png | Backlog |
| B-09 | Naming | Onboarding says "Medical Conditions" while the profile and Manage Visibility say "Chronic conditions". | P3 | after-blood-*.png | Backlog (tests use "Chronic conditions") |
| B-10 | Surgical history | Surgery is collected but never shown or shared anywhere; its purpose is not explained. | P3 | audit/onb6-yes-d.png | Backlog |

## Review follow-up (Sub-Brain 04, CHANGES REQUIRED, fixed)

Selections are kept (hidden) while the conditions answer is not "Yes" and are stripped on save; deselecting "Other" keeps typed entries. One privacy notice per screen, worded for active sharing. Orphan live region removed (Clear selection sits beside the hint). Errors are red and receive focus; the answer error is linked to the radio group; focus moves after Remove. Toggle chips show a check mark. Manage Visibility says "You answered ..., so there is nothing to share" for explicit No / Not sure (and No for allergies and medications). "Not recorded" on profile cards is muted.

## Not verified in this pass

OCR review-before-save was not re-walked (covered by the existing demo specs and unchanged). The AI assessment result and saved-assessment states were not re-exercised. Screen-reader output was checked through the accessibility tree only (radio groups expose names and checked state), not with a screen reader. The Arabic UI exists only on the landing page and the responder page; both were checked, the patient app has no Arabic.
