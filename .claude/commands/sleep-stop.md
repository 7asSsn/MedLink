---
description: Stop Sleep Mode, release caffeinate and summarize
---
Call `codex_get_status`; if a run is active ask whether to `codex_cancel_task` first (do not cancel silently unless the owner said to). Call `sleep_stop` (kills `caffeinate`, restores normal system sleep), stop the `/loop`, then call `morning_report` and summarize.
