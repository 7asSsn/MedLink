# Report traceability

Source: *MedLink Smart Emergency Medical Data Sharing System 3.docx*, Chapter 3, functional and non-functional requirement tables. All rows await implementation evidence. Append module, test ID, result and release when verified.

| ID | Requirement | Acceptance from report | Phase |
|---|---|---|---|
| FR-01 | User Registration, Login, and Dashboard | Provides authenticated access to user-specific medical information and profile management functions. | 04–06 |
| FR-02 | Medical Profile Creation and Management | Provides structured and up-to-date medical information for emergency access, with profile data stored and retrieved securely through Cloud Firestore. | 05–06 |
| FR-03 | NFC Tag Linkage and Emergency Profile Access | Provides contactless, browser-based access to the designated emergency medical profile without requiring the responder to install a dedicated application. | 09 |
| FR-04 | AI-Based Emergency Risk Classification | Provides supportive risk-related information alongside the patient's emergency medical data. | 08 |
| FR-05 | Emergency Profile Display | Allows emergency responders to retrieve relevant medical information through the NFC-based access workflow without requiring authenticated user access. | 10 |
| NFR-01 | Performance | Profile load time ≤ 2 seconds, measured from emergency profile access to complete page rendering. | 12–14 |
| NFR-02 | Availability | Target system availability ≥ 99.5% per month supported by managed cloud infrastructure. | 12–14 |
| NFR-03 | Security | 100% HTTPS enforcement; Firestore Security Rules validated through access-control testing. | 12–14 |
| NFR-04 | Scalability | System operates reliably under representative test loads, with the Emergency Profile Page maintaining the NFR-01 performance target under tested conditions. | 12–14 |
| NFR-05 | Usability | Critical health indicators and contact actions are clearly identifiable and functional on supported mobile devices during usability evaluation. | 12–14 |
| NFR-06 | Compatibility | NFC-based access and Emergency Profile Page rendering validated on representative supported devices and mobile browsers, including iOS Safari and Android Chrome. | 12–14 |
| NFR-07 | Maintainability | Codebase organized into reusable components and structured modules, accompanied by clear technical documentation. | 12–14 |
| NFR-08 | AI Model Performance | Model classification accuracy target ≥ 85%, with precision and recall reported for each risk category. | 12–14 |

Evidence note · 2026-12-11: FR-05 is implemented and locally verified on the emulator (Phase 3, uncommitted). NFR-01 measured locally at about 0.15 s; real-network timing pending. NFR-06 device testing on iOS Safari and Android Chrome pending.

Approved extensions from the initialization brief: private reports and OCR review (07), per-field sharing, revocation and replacement (09–11), responsive themes and accessibility (03,13). Demonstrate that extracted data changes a profile only after confirmation and never exposes an attachment publicly.
