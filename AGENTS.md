# Working on MedLink

At session start read GOALS.md, PLANS.md, docs/STATUS.md, docs/HANDOFF.md and relevant requirements and ADRs. Inspect files and Git status. Confirm the approved phase before coding. Requirements approved by the owner precede the report, final Figma, repository specifications and verified implementation in that order. Record conflicts for decision.

Use React, JavaScript, Tailwind, Firebase and independent Flask inference. Share components across themes and respect actual desktop/mobile frames. Separate routing, features, validation and data access. Apply owner-only access, explicit field sharing, synthetic fixtures and token-redacted logging. Keep secrets and real records outside Git.

Use EGM brainstorming, drafting, review and resolution for major changes, lite for small changes and drift checks at handoff. A feature is done after its approved behavior, relevant UI states, accessibility, responsive layout, rules and regression checks pass. Record changed files, tests actually run, unresolved findings and next task in the session log, STATUS and HANDOFF. Codex never commits, pushes or opens PRs. Under the owner-approved Autonomous Execution & Approval Policy (2026-12-11, `docs/WORKFLOW.md` §2), Claude commits verified work, pushes approved feature branches and opens or updates PRs; merges, deployments and the other restricted operations still need explicit owner approval.

## Codex execution rules
Full policy: `docs/WORKFLOW.md`.
- Execute only tasks Claude authorized through the orchestrator; the prompt and acceptance criteria are your scope. Stay inside the given workspace.
- Never approve your own work; Claude and Sub-Brain 04 review.
- Never commit, push, merge, deploy, edit Figma, start a phase, or change security/privacy/consent rules.
- Do not read or print credentials (`~/.codex/auth.json`, `.env`, service accounts). Use synthetic data and emulators only.
- If the task is paused, cancelled or the lease expires, stop and leave state intact (do not clean up partial work).
- Finish with a report: changed files, commands and tests actually run with results, unresolved findings, suggested next step.
