---
description: Resume Sleep Mode after a pause (explicit reauthorization with a fresh lease)
argument-hint: [leaseMinutes]
---
Review `sleep_status` and the active task's blockers and checkpoint first. If the pause was caused by a failure you do not understand, fix or escalate before resuming. Then call `sleep_resume` with `leaseMinutes` = "$ARGUMENTS" (default 30, max 60) and continue the `/sleep-mode` loop. If Sleep Mode is not active, tell the owner to use `/sleep-mode`.
