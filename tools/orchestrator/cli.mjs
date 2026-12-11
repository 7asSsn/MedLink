#!/usr/bin/env node
// Read-only CLI plus `pause` (which only reduces authority). Deliberately NO resume/authorize/queue add:
// anything that grants authority is reachable only through the MCP server (Claude session).
import { createCore } from './core.mjs';

const [cmd, ...rest] = process.argv.slice(2);
const core = createCore();
const out = (o) => console.log(JSON.stringify(o, null, 2));
try {
  switch (cmd) {
    case 'status': out({ status: await core.call('codex_get_status'), sleep: await core.call('sleep_status') }); break;
    case 'pause': out(await core.call('orchestrator_pause', { reason: rest.join(' ') || 'paused from CLI' })); break;
    case 'report': out(await core.call('morning_report')); break;
    case 'queue':
      if (!rest[0] || rest[0] === 'list') out(await core.call('queue_list', rest[1] ? { status: rest[1] } : {}));
      else throw new Error('usage: queue list [STATUS]');
      break;
    default: console.error('usage: cli.mjs status|pause [reason]|report|queue list [STATUS]'); process.exitCode = 2;
  }
} catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
