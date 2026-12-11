// Spawns Codex CLI non-interactively, streams JSONL to a run log, captures session id / last message.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WATCHDOG = path.join(path.dirname(fileURLToPath(import.meta.url)), 'watchdog.mjs');

export const DEFAULT_CODEX_BIN = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
// Allowlisted environment for Codex: no API keys or cloud/CI credentials. Extra names via ORCH_CODEX_ENV_PASSTHROUGH
// (comma list) can never override the denylist.
const ENV_ALLOW = /^(PATH|HOME|USER|LOGNAME|SHELL|LANG|LC_[A-Z_]+|TMPDIR|TERM|CODEX_HOME)$/;
const ENV_DENY = /^(OPENAI_API_KEY|CODEX_API_KEY|ANTHROPIC_.*|FIREBASE_.*|GOOGLE_.*|GITHUB_TOKEN|GH_TOKEN|AWS_.*)$/;
export function codexEnv(env = process.env) {
  const extra = (env.ORCH_CODEX_ENV_PASSTHROUGH || '').split(',').map((x) => x.trim()).filter(Boolean);
  const out = {};
  for (const [k, v] of Object.entries(env)) if ((ENV_ALLOW.test(k) || extra.includes(k)) && !ENV_DENY.test(k) && v !== undefined) out[k] = v;
  return out;
}
export const codexBin = (env = process.env) => env.CODEX_BIN || DEFAULT_CODEX_BIN;

export function classifyFailure({ exitCode, text = '', timedOut = false, cancelled = false }) {
  if (cancelled) return 'cancelled';
  if (timedOut) return 'timeout';
  if (exitCode === 0) return null;
  if (/usage limit|rate[- ]?limit|quota|too many requests|try again at|\b429\b|credits/i.test(text)) return 'usage_limit';
  if (/unauthori[sz]ed|\b401\b|not logged in|log ?in required|please (log ?in|sign ?in)|authenticat|invalid (api )?(key|token)|token (has )?expired/i.test(text)) return 'auth';
  if (/sandbox|permission denied|operation not permitted|EACCES|EPERM|approval (required|denied)|read-only file system/i.test(text)) return 'sandbox';
  return 'other';
}

// mode 'new' | 'resume'. Never passes dangerous bypass flags; sandbox is always workspace-write.
export function buildArgs({ mode, sessionId, prompt, effort, workspace, lastMessageFile, model }) {
  const common = ['--json', '-o', lastMessageFile, '-c', `model_reasoning_effort=${effort}`];
  if (model) common.push('-m', model);
  if (mode === 'resume') {
    return ['exec', 'resume', ...common, '-c', 'sandbox_mode="workspace-write"', '--', sessionId, prompt];
  }
  return ['exec', ...common, '-C', workspace, '-s', 'workspace-write', '--', prompt];
}

export function startCodex({ bin, mode, sessionId, prompt, effort = 'medium', workspace, runsDir, taskId, timeoutMs = 30 * 60 * 1000, graceMs = 5000, model, env = process.env }) {
  fs.mkdirSync(runsDir, { recursive: true });
  const logFile = path.join(runsDir, `${taskId}.jsonl`);
  const lastMessageFile = path.join(runsDir, `${taskId}.last.txt`);
  try { fs.rmSync(lastMessageFile, { force: true }); } catch { /* ignore */ }
  const log = fs.createWriteStream(logFile, { flags: 'a', mode: 0o600 });
  const args = buildArgs({ mode, sessionId, prompt, effort, workspace, lastMessageFile, model });
  const t0 = Date.now();
  const run = { sessionId: mode === 'resume' ? sessionId : null, pid: null, terminationReason: null, args, logFile, lastMessageFile };
  let errText = '';
  let timedOut = false;
  // The watchdog (own process group) runs Codex and kills the whole group if this server dies.
  const child = spawn(process.execPath, [WATCHDOG, String(process.pid), String(graceMs), bin, ...args], { cwd: workspace, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: codexEnv(env) });
  run.pid = child.pid;
  run.child = child;
  const killGroup = (sig) => { try { process.kill(-child.pid, sig); } catch { try { child.kill(sig); } catch { /* gone */ } } };
  run.cancel = (reason = 'cancelled') => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    run.terminationReason = run.terminationReason || reason;
    killGroup('SIGTERM');
    const t = setTimeout(() => killGroup('SIGKILL'), graceMs);
    t.unref();
    child.once('close', () => clearTimeout(t));
  };
  const timer = setTimeout(() => { timedOut = true; run.cancel('timeout'); }, timeoutMs);
  let buf = '';
  child.stdout.on('data', (d) => {
    log.write(d);
    buf += d.toString('utf8');
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i); buf = buf.slice(i + 1);
      try {
        const ev = JSON.parse(line);
        if (ev.type === 'thread.started' && ev.thread_id) { run.sessionId = ev.thread_id; run.onSession?.(ev.thread_id); }
        if (ev.type === 'error' && ev.message) errText += ` ${ev.message}`;
        if (ev.type === 'turn.failed' && ev.error?.message) errText += ` ${ev.error.message}`;
      } catch { /* non-JSON line */ }
    }
  });
  child.stderr.on('data', (d) => { errText += ` ${d.toString('utf8')}`; log.write(`{"type":"stderr","text":${JSON.stringify(d.toString('utf8').slice(0, 2000))}}\n`); });
  run.done = new Promise((resolve) => {
    const finish = (exitCode, signal, spawnError) => {
      clearTimeout(timer);
      log.end();
      let lastMessage = '';
      try { lastMessage = fs.readFileSync(lastMessageFile, 'utf8'); } catch { /* none */ }
      const text = errText + (spawnError ? ` ${spawnError.message}` : '');
      const cancelled = !timedOut && ['cancel', 'pause', 'client-gone', 'lease-expired', 'takeover', 'budget'].includes(run.terminationReason);
      const code = exitCode ?? (signal ? 128 : 1);
      resolve({
        exitCode: code, signal, sessionId: run.sessionId, lastMessage: lastMessage.slice(0, 4000), durationMs: Date.now() - t0,
        failureClass: spawnError && /ENOENT/.test(spawnError.message) ? 'other' : classifyFailure({ exitCode: code, text, timedOut, cancelled }),
        errorText: text.trim().slice(0, 500), terminationReason: run.terminationReason, logFile,
      });
    };
    child.once('error', (e) => finish(1, null, e));
    child.once('close', (code, signal) => finish(code, signal));
  });
  return run;
}
