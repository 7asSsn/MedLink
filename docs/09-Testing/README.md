# Evidence plan

Use synthetic patients A and B and an anonymous responder. Exercise owner, cross-owner and anonymous reads/writes against Firestore and Storage emulators. Test stale revision, replacement races, retry after interrupted upload, removal of sharing and deletion. Record rule test IDs per requirement.

Unit-test schemas, projection and model transformations. Component-test loading, empty, success, validation and error states. E2E-test sign-in → resume setup → change visibility → tap → call → revoke. Compare rendered layouts against linked Figma frames on actual reference sizes and intermediate widths in both modes. Check keyboard order, focus, screen reader labels, contrast, touch targets and severity text.

For NFR-01 measure navigation start to complete visible required data, using recorded bandwidth/latency and device/browser on Wi-Fi and 4G. Run repeated cold and warm trials, retain raw timings and report median, p95 and failures against ≤2 s. Agree acceptance statistic and representative concurrent load before release. Use synthetic availability probes to evaluate 99.5% monthly. Record real-device tap results separately from browser tests. OCR and AI evaluation protocols are in the AI chapter.
