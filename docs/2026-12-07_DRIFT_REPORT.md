## Status and handoff

- The previous status predates live Firebase sign-in and the protected account route. It also omits browser evidence for the unverified-account gate and sign-out.

## Product journeys

- Setup state is held in React memory. Reloading or leaving the route loses the draft and completion state.
- The current dashboard is a summary in the setup flow. Account-level navigation, profile management and emergency sharing are pending.

## Requirements and testing

- FR-01 has partial browser evidence for login, route protection, the verification gate and logout. Completing verification with an actual mailbox and finishing setup through the dashboard still need an end-to-end test.
- FR-02 through FR-05 remain open for profile persistence, NFC linkage, assessment and responder display. Firestore rules and NFC device tests have no recorded execution evidence.

## Architecture and Firebase

- Firebase Authentication is wired. The proposed Firestore data model, owner-only rules, private Storage and published emergency projection are pending.
- Registration sends a Firebase verification link. If sending fails, the frontend proceeds to the verification screen without communicating the initial delivery failure there.

## Frontend and design system

- The account route covers verification, setup and a dashboard summary. The summary omits several elements and interactions visible in the approved dashboard frame. Responsive visual sign-off for setup and the dashboard is pending.
- The UI uses component CSS and several literal colors. Full semantic token mapping and theme switching remain planned.

## AI, OCR and NFC

- The report step is skippable and currently cannot upload files. OCR, model inference and saved assessments are planned.
- Card issuance, revocation, responder view and physical tag checks are planned.

## FIGMA-SCREEN-AUDIT.md · Post-verification frontend

- Figma's separate Medical Profile read and edit variants still use the shared setup forms after navigation from the implemented profile overview. My Account has its own layout, while the Security, Privacy & Access and Preferences tabs still have limited content.
- Figma shows example risk, linked NFC and sharing states. The Pages build uses the actual empty/unavailable states until those integrations can be verified.
- The Pages design can be exercised with a per-tab synthetic draft. The owner-only cloud save and report upload requirements still depend on a separate deployed rules and persistence check.
