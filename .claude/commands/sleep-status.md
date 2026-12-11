---
description: Show Sleep Mode and orchestrator status
---
Call `sleep_status` and `codex_get_status` (MCP server `medlink-orchestrator`). Report: workflow state, remaining budget, queue counts, active task and lease, whether Codex is marked unavailable, and next action. Report only what the tools return. If the MCP server is unavailable run `node tools/orchestrator/cli.mjs status`.
