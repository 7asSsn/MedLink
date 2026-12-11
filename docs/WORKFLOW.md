# MedLink Workflow Policy (Claude x Codex)

Single shared policy for the Master Brain (Claude) and Codex. Project rules: `AGENTS.md`, `CLAUDE.md`. Security contract: `docs/06-Firebase/README.md`. Design rules: `docs/04-Design-System/README.md`. Current phase: `docs/HANDOFF.md`.

## 1. Roles
- **Claude = Master Brain and decision authority.** Plans, authorizes, reviews, verifies, decides, commits per policy. Runs the five Sub-Brains (`CLAUDE.md`).
- **Codex = primary execution engineer.** Implements only tasks Claude authorized through the orchestrator. Never approves its own work.
- Sub-Brain split (Claude decides/reviews; Codex executes bounded work): 01 design/frontend (Claude designs and visual QA; Codex implements components/tests), 02 architecture/Firebase (Claude owns rules and architecture; Codex implements emulator tests and non-security code), 03 AI/ML (Claude owns methodology; Codex implements pipelines/tests), 04 review/QA (Claude only, read-only, independent), 05 docs/Second Brain (Claude, Haiku-class).

## 2. Autonomous Execution and Approval Policy
Claude may automatically: make UI/UX improvements, fix in-scope bugs, run tests and independent reviews, update docs, commit verified changes, push approved feature branches, and open or update PRs against the correct target once a phase passes engineering, security and visual QA.

Explicit owner approval is required only for: merging PRs; production deployment; production database or service changes; changes to security, privacy or consent rules, medical logic or core architecture; modifying the original Figma file; starting a new unapproved phase; destructive or irreversible operations; additional paid services or materially expanded permissions.

Status: confirmed directly by the owner in the Claude session on 2026-12-11; this policy supersedes earlier manual-approval rules for verified commits, pushes to approved feature branches and PRs. `AGENTS.md` and `CLAUDE.md` reference it. Codex never commits, pushes or opens PRs in any case.

Never commit secrets, credentials, real patient data or unrelated changes. Never bypass platform permission or security controls. If verification fails or a blocking finding remains, do not commit or push.

## 3. Delegation workflow
1. Claude reads state (`orchestrator_get_state`, `docs/HANDOFF.md`) and confirms the approved phase.
2. Claude writes a plan with acceptance criteria and scope.
3. Claude calls `orchestrator_authorize_task` (workspace, branch, criteria, effort, lease <= 60 min).
4. `codex_execute_task` starts Codex in the background (workspace-write sandbox, no commit/push).
5. Claude polls `codex_get_status`, never edits the same files meanwhile.
6. `codex_get_result`: changed files, last message, session id, failure class.
7. Claude inspects the diff and runs tests itself; Sub-Brain 04 reviews independently (security/consent work: Opus).
8. `orchestrator_record_review` (APPROVED / CHANGES_REQUIRED / BLOCKED). Fixes go through `codex_resume_task` (needs a fresh lease).
9. Verified work is committed and pushed by Claude per section 2; docs/session log/STATUS/HANDOFF updated.

## 4. Failover (asymmetric)
- **A. Codex usage/auth limit:** server stops assigning, checkpoints (changed files, session id), sets `CLAUDE_EXECUTING`, marks Codex unavailable. Claude continues the task; resume Codex later with `orchestrator_resume`. Never switch to API keys automatically.
- **B. Claude session ends or lease expires while Codex runs:** Codex is terminated, state becomes `PAUSED_WAITING_FOR_CLAUDE`, checkpoint recorded. Nothing runs until Claude calls `orchestrator_resume` (explicit reauthorization).
- **C. Server restart with stale `CODEX_EXECUTING`:** recovered to `PAUSED_WAITING_FOR_CLAUDE`.
- **D. Claude wants to take over (quality, stuck, A):** `orchestrator_takeover` preserves the session id and partial changes.
- **E. Both unavailable:** state stays paused/blocked; Sleep Mode ends; `/morning-report` lists what is pending. Claude account quota is not observable; the lease is the substitute fail-closed control.

## 5. State machine
`IDLE -> PLANNING -> APPROVED_FOR_EXECUTION -> CODEX_EXECUTING -> REVIEW_PENDING -> VERIFIED -> COMPLETED`; `REVIEW_PENDING -> CHANGES_REQUIRED -> (resume) CODEX_EXECUTING`; any state -> `PAUSED_WAITING_FOR_CLAUDE` (pause, lease expiry, client gone, restart) -> `orchestrator_resume` -> `APPROVED_FOR_EXECUTION`; Codex failure -> `CLAUDE_EXECUTING` (usage/auth) or `BLOCKED` (other). State and run logs live outside every workspace: `~/Library/Application Support/medlink-orchestrator/<sha256(repo path)[:16]>/` (override `ORCHESTRATOR_STATE_DIR` for tests only — never point it inside a workspace or a Codex-writable temp dir such as `/tmp`/`$TMPDIR`; atomic writes, owner-token lock). Implementation: `tools/orchestrator/` (MCP server `medlink-orchestrator` via `.mcp.json`; CLI `node tools/orchestrator/cli.mjs status|pause|report|queue list` is read-only plus `pause`, which only reduces authority; it has no resume, authorize or queue-add).

## 6. Sleep Mode
- Commands: `/sleep-mode`, `/sleep-status`, `/sleep-pause`, `/sleep-resume`, `/sleep-stop`, `/morning-report`.
- Only owner-approved phases/tasks are queued. Restricted or unapproved items become `DEFERRED_FOR_HUMAN_APPROVAL` and are never executed; leaving that state needs an owner approval reference. The keyword/regex filter (objective, scope, acceptance criteria) is defense in depth only; the real gate is `ownerApproved` plus Claude's judgment.
- Budget default 480 min (max 1440), retries default 2. Exceeding retries sets `BLOCKED`. `caffeinate -i -w <server pid> -t <budget>` keeps an awake Mac; budget expiry stops Sleep Mode and terminates any run.
- The Claude session must stay open and the Mac running. Caffeinate cannot keep a suspended or powered-off Mac working; a closed session fails closed.
- Not exposed anywhere: merge, deploy, push, commit tools. Sleep Mode never merges, deploys, changes security/consent rules, or starts an unapproved phase.
- The morning report is built only from recorded state and `git log`; token and quota usage are not reported because they are not observable.

## 7. Skill installation policy
Verify the source (publisher, repository, pinned version), inspect every script before use, install project-local only (never global), and record name, source, version and review result in the session log. Skills that need credentials, network writes or broader permissions need owner approval.

## 8. Model routing summary
Claude: Haiku for retrieval/format/doc updates, Sonnet default for engineering and review, Opus for security/privacy/consent, auth, architecture and hard problems (details in `CLAUDE.md`). Codex effort: `low` trivial/mechanical, `medium` default feature work, `high` complex refactors or tricky debugging. Never downgrade security, privacy, medical or scientific validation to save cost.

## 9. Security boundaries
- Codex runs `workspace-write` only, in a registered `git worktree` (or the repo root if it contains no nested worktree); no `..`, no symlink escapes, never a workspace containing the state directory. `--dangerously-bypass-approvals-and-sandbox` is never used. Codex receives an allowlisted environment (no API keys, cloud or CI tokens).
- Codex does not read credentials (`~/.codex/auth.json`, `.env`, service accounts); the orchestrator never reads or stores them. State holds no secrets or patient data. Emulators and synthetic data only.
- Authorization tools exist only on the MCP server, spawned by the Claude session over stdio; the CLI cannot grant authority. If state is unreadable or replaced during a run, Codex is killed and the orchestrator pauses. If the server dies, a watchdog kills Codex's process group.
- Residual risk: any local process with filesystem access to the state directory outside the workspace (not Codex, whose sandbox cannot write there) could still alter state or start a second MCP server. Run logs may contain code and prompts: keep them local.
- Verification status: real Codex execute and resume are UNVERIFIED (account hit its usage limit; only failure classification and CLI argument parsing were observed live). The resume sandbox setting `-c sandbox_mode="workspace-write"` is unverified until a real resume runs. Re-run `tools/orchestrator/smoke-real-codex.mjs` after the limit resets.

## Verification status (2026-12-11, Sleep Mode run)
- `node --test tools/orchestrator/test/*.test.mjs`: 31/31 on macOS, 30 pass and 1 skip with `caffeinate` absent; GitHub CI (ubuntu) passed in runs 48697810708 (Orchestrator tests) and 48697810737 (PR checks).
- End-to-end Sleep Mode simulation (`sleep-simulation.test.mjs`, mock Codex): queueing, deferral of restricted and unapproved items, review and correction, usage-limit takeover by Claude, refusal until reauthorization, Codex killed after supervisor loss, paused recovery, Sleep Mode ending on client loss, pause, budget exhaustion and the morning report all verified.
- Unverified: a successful real Codex execute or resume (the ChatGPT Codex usage limit resets 2026-12-12 22:50 local; then run `node tools/orchestrator/smoke-real-codex.mjs`). Also unverified: loading the MCP server inside a Claude Code session (needs `.mcp.json` on the checked-out branch, a new session and owner approval of the project server) and `/loop`-driven Sleep Mode pacing.
