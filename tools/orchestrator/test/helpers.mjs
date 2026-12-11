import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterEach } from 'node:test';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER = path.resolve(here, '../mcp-server.mjs');
export const MOCK = path.join(here, 'mock-codex.mjs');
export const MOCK_CAFFEINATE = path.join(here, 'mock-caffeinate.mjs');
// State dir is always OUTSIDE the temp repo (as in production).
export const stateDirFor = (root) => `${root}-state`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function tempRepo() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'orch-test-')));
  const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.invalid'); g('config', 'user.name', 't');
  fs.writeFileSync(path.join(dir, 'README.md'), 'x\n'); g('add', '.'); g('commit', '-q', '-m', 'init');
  return dir;
}

const live = new Set();
// Never leave servers behind after a failing test (they would keep the runner alive).
afterEach(() => { for (const c of live) { try { c.kill('SIGKILL'); } catch { /* gone */ } } live.clear(); });
process.on('exit', () => { for (const c of live) try { c.kill('SIGKILL'); } catch {} });

export function startServer(root, extraEnv = {}) {
  const env = { ...process.env, ORCHESTRATOR_ROOT: root, ORCHESTRATOR_STATE_DIR: stateDirFor(root), CODEX_BIN: MOCK, CAFFEINATE_BIN: MOCK_CAFFEINATE, ORCH_TICK_MS: '100', ORCH_CODEX_ENV_PASSTHROUGH: 'MOCK_ARGV_LOG,MOCK_ENV_LOG,MOCK_PID_FILE', ORCH_KILL_GRACE_MS: '300', ...extraEnv };
  const child = spawn('node', [SERVER], { env, stdio: ['pipe', 'pipe', 'pipe'] });
  let buf = ''; let nextId = 1; const waiters = new Map(); const stderr = [];
  child.stderr.on('data', (d) => stderr.push(d.toString()));
  child.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      const m = JSON.parse(line);
      waiters.get(m.id)?.(m); waiters.delete(m.id);
    }
  });
  live.add(child);
  const exited = new Promise((r) => child.once('exit', (...a) => { live.delete(child); r(...a); }));
  const rpc = (method, params) => new Promise((res) => { const id = nextId++; waiters.set(id, res); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`); });
  const api = {
    child, exited, stderr, rpc,
    notify: (method, params) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`),
    async init() { const r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } }); api.notify('notifications/initialized'); return r; },
    async call(name, args = {}) {
      const r = await rpc('tools/call', { name, arguments: args });
      const text = r.result?.content?.[0]?.text ?? '';
      return { isError: !!r.result?.isError, text, data: r.result?.isError ? null : JSON.parse(text), raw: r };
    },
    async ok(name, args) { const r = await api.call(name, args); if (r.isError) throw new Error(`${name} failed: ${r.text}`); return r.data; },
    async close() { child.stdin.end(); const t = setTimeout(() => child.kill('SIGKILL'), 8000); await exited; clearTimeout(t); },
  };
  return api;
}

export const readState = (root) => JSON.parse(fs.readFileSync(path.join(stateDirFor(root), 'state.json'), 'utf8'));
export const writeStateRaw = (root, s) => fs.writeFileSync(path.join(stateDirFor(root), 'state.json'), JSON.stringify(s));
export async function waitFor(fn, ms = 8000) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error('waitFor timed out'); await sleep(50); }
}
export const authArgs = (root, over = {}) => ({ taskId: 't1', objective: 'make hello', workspace: root, branch: 'main', acceptanceCriteria: ['hello.txt exists'], effort: 'low', leaseMinutes: 5, ...over });
export const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
