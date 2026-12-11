#!/usr/bin/env node
// Runs Codex as its child inside its own process group and kills the group if the orchestrator server (parent pid) dies.
// Usage: watchdog.mjs <serverPid> <graceMs> <bin> [args...]
import { spawn } from 'node:child_process';
import os from 'node:os';

const [serverPid, graceMs, bin, ...args] = process.argv.slice(2);
const parent = Number(serverPid);
const grace = Number(graceMs) || 5000;
const child = spawn(bin, args, { stdio: 'inherit' });
const fwd = (sig) => () => { try { child.kill(sig); } catch { /* gone */ } };
process.on('SIGTERM', fwd('SIGTERM'));
process.on('SIGHUP', fwd('SIGTERM'));
child.on('error', (e) => { process.stderr.write(`spawn failed: ${e.message}\n`); process.exit(127); });
child.on('exit', (code, sig) => process.exit(code ?? (sig ? 128 + (os.constants.signals[sig] || 0) : 1)));
let dying = false;
setInterval(() => {
  try { process.kill(parent, 0); } catch (e) {
    if (e.code !== 'ESRCH' || dying) return;
    dying = true;
    try { process.kill(-process.pid, 'SIGTERM'); } catch { /* ignore */ }
    setTimeout(() => { try { process.kill(-process.pid, 'SIGKILL'); } catch { /* ignore */ } process.exit(137); }, grace);
  }
}, 250);
