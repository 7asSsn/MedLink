---
description: Pause Sleep Mode and terminate any running Codex task with a checkpoint
argument-hint: [reason]
---
Call `sleep_pause` with reason "$ARGUMENTS" (default "owner requested pause"). Then show `codex_get_status` and the checkpoint (changed files, Codex session id). Do not resume without an explicit instruction.
