// Persistent orchestrator state. Stdlib only. Never store secrets or patient data here.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

export const WORKFLOW_STATES = ['IDLE', 'PLANNING', 'APPROVED_FOR_EXECUTION', 'CODEX_EXECUTING', 'CLAUDE_EXECUTING',
  'REVIEW_PENDING', 'CHANGES_REQUIRED', 'VERIFIED', 'PAUSED_WAITING_FOR_CLAUDE', 'BLOCKED', 'COMPLETED'];
export const QUEUE_STATUSES = ['READY', 'PLANNING', 'IN_PROGRESS', 'REVIEW_PENDING', 'CHANGES_REQUIRED', 'VERIFIED',
  'BLOCKED', 'DEFERRED_FOR_HUMAN_APPROVAL', 'PAUSED_WAITING_FOR_CLAUDE', 'COMPLETED'];
export const MAX_EVENTS = 200;
const LOCK_STALE_MS = 15000;

// State and run logs live OUTSIDE every workspace so a workspace-write Codex cannot reach them.
export function stateDir(root, env = process.env) {
  if (env.ORCHESTRATOR_STATE_DIR) return path.resolve(env.ORCHESTRATOR_STATE_DIR);
  const h = crypto.createHash('sha256').update(root).digest('hex').slice(0, 16);
  const base = process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support')
    : (env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'));
  return path.join(base, 'medlink-orchestrator', h);
}
export const statePath = (root) => path.join(stateDir(root), 'state.json');
const lockPath = (root) => path.join(stateDir(root), 'state.lock');

export function defaultState() {
  return {
    version: 1, phase: null, workflowState: 'IDLE', codexUnavailable: false, activeTask: null, queue: [],
    sleep: { active: false, paused: false, startedAt: null, budgetMinutes: null, maxRetries: 2, caffeinatePid: null },
    events: [],
  };
}

export function loadState(root) {
  let raw;
  try { raw = fs.readFileSync(statePath(root), 'utf8'); } catch (e) { if (e.code === 'ENOENT') return defaultState(); throw e; }
  try { return { ...defaultState(), ...JSON.parse(raw) }; } catch (e) {
    throw new Error(`state.json is corrupt (${e.message}); refusing to overwrite. Inspect or remove ${statePath(root)}`);
  }
}

export function writeStateAtomic(root, state) {
  fs.mkdirSync(stateDir(root), { recursive: true, mode: 0o700 });
  const tmp = `${statePath(root)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  const fd = fs.openSync(tmp, 'w', 0o600);
  try { fs.writeSync(fd, JSON.stringify(state, null, 2)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, statePath(root));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pidAlive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

function lockIsStale(lp) {
  let txt;
  try { txt = fs.readFileSync(lp, 'utf8'); } catch { return { stale: false, txt: null, gone: true }; }
  let info = null;
  try { info = JSON.parse(txt); } catch { /* partially written lock: judge by mtime */ }
  let age = 0;
  try { age = Date.now() - fs.statSync(lp).mtimeMs; } catch { return { stale: false, txt, gone: true }; }
  const dead = info && Number.isInteger(info.pid) && !pidAlive(info.pid);
  return { stale: dead || age > LOCK_STALE_MS, txt };
}

export async function withLock(root, fn, { timeoutMs = 20000 } = {}) {
  fs.mkdirSync(stateDir(root), { recursive: true, mode: 0o700 });
  const lp = lockPath(root);
  const deadline = Date.now() + timeoutMs;
  const token = crypto.randomBytes(8).toString('hex');
  for (;;) {
    try {
      const fd = fs.openSync(lp, 'wx', 0o600);
      fs.writeSync(fd, JSON.stringify({ pid: process.pid, ts: Date.now(), token }));
      fs.closeSync(fd);
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const s = lockIsStale(lp);
      if (s.stale) {
        // Stale-lock recovery: re-check content right before removal to narrow the race window.
        try { if (fs.readFileSync(lp, 'utf8') === s.txt) fs.renameSync(lp, `${lp}.stale.${process.pid}.${Date.now()}`); } catch { /* someone else took it */ }
        for (const f of fs.readdirSync(stateDir(root))) if (f.startsWith('state.lock.stale.')) { try { fs.unlinkSync(path.join(stateDir(root), f)); } catch { /* ignore */ } }
        continue;
      }
      if (Date.now() > deadline) throw new Error('timed out waiting for state lock');
      await sleep(5 + Math.random() * 15);
    }
  }
  try { return await fn(); } finally {
    // Only remove the lock if it is still ours (it may have been judged stale and taken over).
    try { if (JSON.parse(fs.readFileSync(lp, 'utf8')).token === token) fs.unlinkSync(lp); } catch { /* gone or not ours */ }
  }
}

// Read-modify-write under the exclusive lock. `mutator(state)` may mutate in place or return a value.
export async function updateState(root, mutator) {
  return withLock(root, async () => {
    const state = loadState(root);
    const result = await mutator(state);
    writeStateAtomic(root, state);
    return result;
  });
}

export function addEvent(state, type, message, taskId = null) {
  state.events.push({ ts: new Date().toISOString(), type, message: String(message).slice(0, 500), ...(taskId ? { taskId } : {}) });
  if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
}
