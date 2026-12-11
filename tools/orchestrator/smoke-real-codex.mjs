#!/usr/bin/env node
// Manual smoke test against the REAL Codex CLI (not part of the automated suite). One run + one resume, effort low.
// Usage: node tools/orchestrator/smoke-real-codex.mjs      (uses CODEX_BIN or the default ChatGPT.app path)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createCore } from './core.mjs';

const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'orch-smoke-')));
const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't');
fs.writeFileSync(path.join(dir, 'README.md'), 'smoke\n'); g('add', '.'); g('commit', '-q', '-m', 'init');

const core = createCore({ root: dir, env: { ...process.env, ORCH_RUN_TIMEOUT_MS: String(5 * 60 * 1000) } });
const redact = (id) => (id ? `${id.slice(0, 8)}...` : null);
const status = () => core.call('codex_get_status');
const waitDone = async () => { for (;;) { const s = await status(); if (s.workflowState !== 'CODEX_EXECUTING') return s; await new Promise((r) => setTimeout(r, 500)); } };
const summary = async (label) => {
  const r = await core.call('codex_get_result', { taskId: 'smoke1' });
  console.log(JSON.stringify({ step: label, state: r.workflowState, runStatus: r.runStatus, failureClass: r.failureClass, exitCode: r.exitCode, changedFiles: r.changedFiles, sessionId: redact(r.sessionId), durationMs: r.durationMs, lastMessage: r.lastMessage.slice(0, 120) }));
  return r;
};
let code = 0;
try {
  await core.call('orchestrator_authorize_task', { taskId: 'smoke1', objective: 'smoke test', workspace: dir, branch: 'main', acceptanceCriteria: ['hello.txt contains hi'], effort: 'low', leaseMinutes: 10 });
  await core.call('codex_execute_task', { taskId: 'smoke1', prompt: 'Create a file hello.txt containing exactly: hi' });
  await waitDone();
  const r1 = await summary('execute');
  const f = path.join(dir, 'hello.txt');
  if (r1.failureClass) { console.log(`RESULT: Codex run failed (${r1.failureClass}); resume step skipped.`); code = 2; }
  else {
    console.log('hello.txt:', fs.existsSync(f) ? JSON.stringify(fs.readFileSync(f, 'utf8')) : 'MISSING');
    await core.call('codex_resume_task', { taskId: 'smoke1', prompt: 'Append a second line to hello.txt: second' });
    await waitDone();
    await summary('resume');
    const txt = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    console.log('hello.txt after resume:', JSON.stringify(txt));
    const ok = /hi/.test(txt) && txt.trim().split('\n').length >= 2;
    console.log(`RESULT: ${ok ? 'PASS' : 'FAIL'}`); code = ok ? 0 : 1;
  }
} catch (e) { console.log(`RESULT: ERROR ${e.message}`); code = 1; }
finally { await core.shutdown(); console.log(`temp repo: ${dir}`); process.exit(code); }
