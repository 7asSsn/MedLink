import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { updateState, loadState, statePath, addEvent, defaultState, MAX_EVENTS } from '../state.mjs';
import { classifyFailure, buildArgs } from '../codex-runner.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = () => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'orch-state-'))); process.env.ORCHESTRATOR_STATE_DIR = path.join(d, 'state'); return d; };

test('10 concurrent writers across processes do not corrupt or lose updates', { timeout: 90000 }, async () => {
  const root = tmp();
  const procs = Array.from({ length: 6 }, () => new Promise((res, rej) => {
    const c = spawn('node', [path.join(here, 'writer.mjs'), root, '25'], { stdio: 'inherit', env: process.env });
    c.on('exit', (code) => (code === 0 ? res() : rej(new Error(`writer exit ${code}`))));
  }));
  await Promise.all(procs);
  assert.equal(loadState(root).counter, 150);
  JSON.parse(fs.readFileSync(statePath(root), 'utf8'));
  assert.deepEqual(fs.readdirSync(process.env.ORCHESTRATOR_STATE_DIR).filter((f) => f !== 'state.json'), [], 'no leftover tmp/lock files');
});

test('10b stale lock (dead pid / old) is recovered; live fresh lock is respected', { timeout: 90000 }, async () => {
  const root = tmp(); fs.mkdirSync(process.env.ORCHESTRATOR_STATE_DIR, { recursive: true });
  const lock = path.join(process.env.ORCHESTRATOR_STATE_DIR, 'state.lock');
  fs.writeFileSync(lock, JSON.stringify({ pid: 2 ** 22 + 12345, ts: Date.now() })); // dead pid
  await updateState(root, (s) => { s.x = 1; });
  assert.equal(loadState(root).x, 1);
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, ts: Date.now() })); // live holder, fresh
  await assert.rejects(() => import('../state.mjs').then((m) => m.withLock(root, async () => {}, { timeoutMs: 300 })), /timed out/);
  const old = new Date(Date.now() - 60000); fs.utimesSync(lock, old, old);
  await updateState(root, (s) => { s.y = 2; }); // stale by age
  assert.equal(loadState(root).y, 2);
});

test('10c lock release only removes the lock this holder owns', { timeout: 90000 }, async () => {
  const root = tmp(); const lock = path.join(process.env.ORCHESTRATOR_STATE_DIR, 'state.lock');
  const { withLock } = await import('../state.mjs');
  await withLock(root, async () => { fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, ts: Date.now(), token: 'someone-else' })); });
  assert.equal(JSON.parse(fs.readFileSync(lock, 'utf8')).token, 'someone-else', 'foreign lock left intact');
  fs.unlinkSync(lock);
});

test('corrupt state is never silently overwritten; events are bounded', { timeout: 90000 }, async () => {
  const root = tmp(); fs.mkdirSync(process.env.ORCHESTRATOR_STATE_DIR, { recursive: true });
  fs.writeFileSync(statePath(root), '{not json');
  await assert.rejects(() => updateState(root, () => {}), /corrupt/);
  assert.equal(fs.readFileSync(statePath(root), 'utf8'), '{not json');
  const s = defaultState(); for (let i = 0; i < MAX_EVENTS + 50; i++) addEvent(s, 't', `e${i}`);
  assert.equal(s.events.length, MAX_EVENTS); assert.equal(s.events.at(-1).message, `e${MAX_EVENTS + 49}`);
});

test('failure classification and safe codex args', { timeout: 30000 }, () => {
  const c = (o) => classifyFailure(o);
  assert.equal(c({ exitCode: 0 }), null);
  assert.equal(c({ exitCode: 1, text: "You've hit your usage limit" }), 'usage_limit');
  assert.equal(c({ exitCode: 1, text: '429 Too Many Requests' }), 'usage_limit');
  assert.equal(c({ exitCode: 1, text: '401 Unauthorized' }), 'auth');
  assert.equal(c({ exitCode: 1, text: 'Not logged in' }), 'auth');
  assert.equal(c({ exitCode: 1, text: 'sandbox denied: operation not permitted' }), 'sandbox');
  assert.equal(c({ exitCode: 1, text: 'weird' }), 'other');
  assert.equal(c({ exitCode: 143, timedOut: true }), 'timeout');
  assert.equal(c({ exitCode: 143, cancelled: true }), 'cancelled');
  const a = buildArgs({ mode: 'new', prompt: '--help', effort: 'low', workspace: '/w', lastMessageFile: '/l' });
  assert.deepEqual(a.slice(-2), ['--', '--help']); assert.ok(a.includes('workspace-write'));
  const r = buildArgs({ mode: 'resume', sessionId: 'abc', prompt: 'p', effort: 'high', workspace: '/w', lastMessageFile: '/l' });
  assert.deepEqual(r.slice(0, 2), ['exec', 'resume']); assert.deepEqual(r.slice(-3), ['--', 'abc', 'p']);
  assert.ok(![...a, ...r].some((x) => /dangerously|ephemeral/.test(x)));
});
