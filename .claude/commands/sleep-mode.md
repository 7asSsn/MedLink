---
description: Start Sleep Mode - run owner-approved queued tasks autonomously within a time budget
argument-hint: <approved phases/tasks> [budget=480] [retries=2]
---
Start Sleep Mode per `docs/WORKFLOW.md` for: $ARGUMENTS

1. Confirm every phase/task in the arguments is owner-approved (check `docs/HANDOFF.md`, `PLANS.md`). Refuse to queue anything unapproved; queue restricted items only as `DEFERRED_FOR_HUMAN_APPROVAL` (`queue_add` does this automatically unless `ownerApproved: true`; never set it without a recorded owner approval).
2. `queue_add` each approved task (objective, scope, acceptanceCriteria, dependencies, executor, subBrain, priority).
3. `sleep_start` with `budgetMinutes` (default 480, max 1440) and `maxRetries` (default 2). This starts `caffeinate`.
4. Run the loop with `/loop` in dynamic mode (self-paced): each tick call `queue_next`; plan, `orchestrator_authorize_task` (lease <= 60 min), `codex_execute_task`, poll `codex_get_status`, review independently (Sub-Brain 04), `orchestrator_record_review`, then `queue_update` with verification/evidence. Commit/push only verified work on approved feature branches per the Autonomous Execution policy; never merge, deploy or start an unapproved phase.
5. On Codex usage/auth failure the server switches to `CLAUDE_EXECUTING`: continue as Claude, or stop. On pause or lease expiry call `orchestrator_resume` deliberately, never automatically after a failure you have not understood.
6. When the queue is empty, budget expires or retries are exhausted, `sleep_stop` and run `/morning-report`.

State the limitation up front: this Claude session and the Mac must stay running. Caffeinate cannot keep a suspended or powered-off machine working; a closed session fails closed (Codex terminated, state paused).
