# Working on MedLink

At session start read GOALS.md, PLANS.md, docs/STATUS.md, docs/HANDOFF.md and relevant requirements and ADRs. Inspect files and Git status. Confirm the approved phase before coding. Requirements approved by the owner precede the report, final Figma, repository specifications and verified implementation in that order. Record conflicts for decision.

Use React, JavaScript, Tailwind, Firebase and independent Flask inference. Share components across themes and respect actual desktop/mobile frames. Separate routing, features, validation and data access. Apply owner-only access, explicit field sharing, synthetic fixtures and token-redacted logging. Keep secrets and real records outside Git.

Use EGM brainstorming, drafting, review and resolution for major changes, lite for small changes and drift checks at handoff.

## Definition of done and product principles (owner, 2026-12-11)

A feature is done only when it is functionally correct, logically complete, visually polished, intuitive, accessible, responsive, consistent with the design system, secure and privacy-preserving, appropriate for healthcare, and independently reviewed. Passing builds and tests is necessary, not sufficient.

- Product value over Figma similarity. Figma is a visual reference: keep the brand, redesign illogical or incomplete interactions.
- Every choice must be complete: "Other" collects detail; lists offer explicit Unknown/None-known options; missing information is never shown as a confirmed absence; entries can be edited, removed and restored.
- Prefer smart inputs (search, typeahead, conditional fields, duplicate detection) when they reduce errors, using deterministic local search over AI calls. Never invent, auto-select, change or discard medical information, and never prescribe doses, schedules or substitutions. OCR and catalog matches are suggestions the patient confirms.
- One connected product: reuse shared data and components, but never move private information into the emergency profile or AI assessment without explicit consent.
- Medical datasets only from verified, legally reusable sources, with provenance and version recorded. Never scrape restricted sources. Paid services and new third-party data transfers need owner approval.
- Proactively find and fix P1/P2 issues within the approved phase and the hard boundaries above (P0 = safety/privacy/integrity, report immediately; P3 = polish, selective). Record other ideas in the improvement backlog (`docs/10-Decisions/BACKLOG.md`) with value, complexity, risk and approval needs.
- Independent review covers usefulness, logic and medical presentation, not only code. Agents never approve their own work or widen their own permissions.

Record changed files, tests actually run, unresolved findings and next task in the session log, STATUS and HANDOFF. Obtain authorization before committing or pushing.
