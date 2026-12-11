// Orchestrator core: tool handlers shared by the MCP server and the CLI. Stdlib only.
// Restricted operations (merge, deploy, push, commit) are intentionally NOT implemented anywhere here.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadState, updateState, addEvent, stateDir, statePath, withLock, writeStateAtomic, defaultState, QUEUE_STATUSES } from './state.mjs';
import { startCodex, codexBin } from './codex-runner.mjs';

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const EFFORTS = ['low', 'medium', 'high'];
// Defense in depth only: the real gate is ownerApproved + Claude's judgment. Stems err toward deferring.
const RESTRICTED_RE = /\b(deploy\w*|merg\w*|delet\w*|remov\w*\s+(\w+\s+){0,2}data|rules?|allowlist\w*|revocation|auth\w*|permission\w*|consent|privacy|risk[- ]threshold|(replac\w*|swap\w*|switch\w*)\s+(the\s+)?model|model\s+(replac\w*|swap\w*)|medical|figma|force|production|prod|billing|paid|destructive|irreversible|new\s+phase|drop\s+(table|database))\b|reset\s+--hard|rm\s+-rf|push\s+(to\s+)?main/i;
const EXEC_OK = ['APPROVED_FOR_EXECUTION', 'CHANGES_REQUIRED'];
const RESUME_OK = ['APPROVED_FOR_EXECUTION', 'CHANGES_REQUIRED', 'REVIEW_PENDING', 'BLOCKED'];

export const isRestricted = (item) => RESTRICTED_RE.test(`${item.objective || ''} ${item.scope || ''} ${(item.acceptanceCriteria || []).join(' ')}`);
const fail = (m) => { throw new Error(m); };
const str = (v, name, max = 4000) => (typeof v === 'string' && v.trim() && v.length <= max ? v : fail(`${name} must be a non-empty string (max ${max})`));
const id = (v, name = 'taskId') => (typeof v === 'string' && ID_RE.test(v) ? v : fail(`${name} must match ${ID_RE}`));
const num = (v, name, min, max, dflt) => {
  if (v === undefined || v === null) return dflt ?? fail(`${name} required`);
  return typeof v === 'number' && Number.isFinite(v) && v > min - 1e-12 && v <= max ? v : fail(`${name} must be a number in (${min}, ${max}]`);
};
const leaseOk = (t) => !!t?.leaseExpiresAt && Date.parse(t.leaseExpiresAt) > Date.now();
const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

export function createCore({ root: rootIn, env = process.env } = {}) {
  const root = fs.realpathSync(rootIn || env.ORCHESTRATOR_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
  const runsDir = path.join(stateDir(root), 'runs');
  const tickMs = Number(env.ORCH_TICK_MS) || 1000;
  const core = { root, run: null, caff: null, timer: null, ticking: false };
  const upd = (fn) => updateState(root, fn);

  function worktreePaths() {
    const out = [root];
    try {
      for (const l of git(root, ['worktree', 'list', '--porcelain']).split('\n')) {
        if (l.startsWith('worktree ')) { try { out.push(fs.realpathSync(l.slice(9))); } catch { /* missing worktree dir */ } }
      }
    } catch { /* not a git repo: only root allowed */ }
    return out;
  }

  // Workspace must resolve (after symlinks) to exactly the repo root or a registered worktree.
  function validateWorkspace(ws) {
    str(ws, 'workspace', 1000);
    if (ws.split(/[\\/]/).includes('..')) fail('workspace rejected: ".." path segments are not allowed');
    let real;
    try { real = fs.realpathSync(path.resolve(root, ws)); } catch { fail('workspace does not exist'); }
    const all = worktreePaths();
    if (!all.includes(real)) fail('workspace rejected: must be the repo root or a registered git worktree of it');
    if (all.some((w) => w !== real && w.startsWith(real + path.sep))) fail('workspace rejected: it contains another registered worktree (use the nested worktree itself)');
    const sd = stateDir(root);
    if (sd === real || sd.startsWith(real + path.sep)) fail('workspace rejected: orchestrator state directory is inside it (set ORCHESTRATOR_STATE_DIR outside every workspace)');
    return real;
  }

  function changedFiles(ws) {
    try {
      return git(ws, ['status', '--porcelain', '-uall']).split('\n').filter(Boolean)
        .map((l) => l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop());
    } catch { return []; }
  }

  function psCommand(pid) {
    try { return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).trim(); } catch { return ''; }
  }
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  // Only signal a recorded pid if it still looks like the expected program (guards against pid reuse). SIGTERM, then SIGKILL.
  async function killVerified(pid, needle) {
    if (!Number.isInteger(pid) || pid <= 1 || !psCommand(pid).includes(needle)) return false;
    const send = (sig) => { for (const target of [-pid, pid]) { try { process.kill(target, sig); } catch { /* try next */ } } };
    send('SIGTERM');
    for (let i = 0; i < 20 && alive(pid); i++) await new Promise((r) => setTimeout(r, 100));
    if (alive(pid)) send('SIGKILL');
    return true;
  }

  function setQueueStatus(s, taskId, status) {
    const it = s.queue.find((q) => q.id === taskId);
    if (!it || it.status === 'DEFERRED_FOR_HUMAN_APPROVAL' || it.status === 'COMPLETED') return it?.status ?? null;
    if (status === 'CHANGES_REQUIRED') {
      it.attempts = (it.attempts || 0) + 1;
      if (it.attempts > s.sleep.maxRetries) {
        status = 'BLOCKED';
        it.blockers = [...(it.blockers || []), `retry limit exceeded (${it.attempts - 1} retries allowed)`];
      }
    }
    it.status = status;
    return status;
  }

  function checkpoint(t) {
    try { if (t?.workspace) t.changedFiles = changedFiles(validateWorkspace(t.workspace)); } catch { /* keep previous list */ }
  }

  async function stopRun(reason) {
    if (!core.run) return false;
    core.run.handle.cancel(reason);
    await core.run.finalized;
    return true;
  }

  async function pause(reason, { by = 'claude' } = {}) {
    const stopped = await stopRun('pause');
    return upd(async (s) => {
      const t = s.activeTask;
      if (!stopped && t?.lastRun?.status === 'running' && s.workflowState === 'CODEX_EXECUTING') {
        await killVerified(t.lastRun.pid, path.basename(codexBin(env)));
        t.lastRun.status = 'interrupted';
      }
      checkpoint(t);
      s.workflowState = 'PAUSED_WAITING_FOR_CLAUDE';
      if (t) { t.nextAction = 'Paused. Claude must call orchestrator_resume (explicit reauthorization) or orchestrator_takeover.'; t.blockers = [...(t.blockers || []), `paused: ${String(reason).slice(0, 200)}`]; }
      if (t?.id) setQueueStatus(s, t.id, 'PAUSED_WAITING_FOR_CLAUDE');
      addEvent(s, 'paused', `${by}: ${reason}`, t?.id);
      return { workflowState: s.workflowState, checkpoint: t ? { changedFiles: t.changedFiles, codexSessionId: t.codexSessionId } : null };
    });
  }

  async function startRun(mode, args) {
    const taskId = id(args.taskId);
    const prompt = str(args.prompt, 'prompt', 20000);
    if (core.run) fail('another Codex run is already active');
    let info;
    await upd((s) => {
      const t = s.activeTask;
      if (!t || t.id !== taskId) fail('no authorized task matches taskId (Claude must call orchestrator_authorize_task first)');
      if (s.workflowState === 'PAUSED_WAITING_FOR_CLAUDE') fail('orchestrator is paused; Claude must call orchestrator_resume');
      if (s.workflowState === 'CODEX_EXECUTING') fail('another Codex run is already active');
      if (s.codexUnavailable) fail('Codex is marked unavailable (usage/auth failure); call orchestrator_resume after resolving, or takeover');
      if (!(mode === 'resume' ? RESUME_OK : EXEC_OK).includes(s.workflowState)) fail(`task is in state ${s.workflowState}; cannot start Codex`);
      if (!leaseOk(t)) fail('lease expired or missing; re-authorize or call orchestrator_resume');
      if (mode === 'resume' && !t.codexSessionId) fail('no saved Codex session id to resume');
      const ws = validateWorkspace(t.workspace);
      const runId = `${taskId}-${Date.now().toString(36)}`;
      s.workflowState = 'CODEX_EXECUTING';
      t.owner = 'codex';
      t.nextAction = 'Wait for Codex to finish, then review.';
      t.lastRun = { runId, mode, startedAt: new Date().toISOString(), status: 'running', pid: null };
      addEvent(s, 'codex_started', `${mode} run ${runId}`, taskId);
      s.queue.length && setQueueStatus(s, taskId, 'IN_PROGRESS');
      info = { ws, runId, sessionId: t.codexSessionId, effort: t.effort || 'medium', criteria: t.acceptanceCriteria || [], objective: t.objective };
    });
    const preamble = `You are the execution engineer for task ${taskId}. Work only inside ${info.ws}. Do NOT run git commit, git push, merge, deploy, or touch files outside the workspace. Do not read credentials. Stay in scope.\nObjective: ${info.objective}\nAcceptance criteria:\n${info.criteria.map((c) => `- ${c}`).join('\n') || '- (none given)'}\n\nTask:\n`;
    let handle;
    try {
      handle = startCodex({ bin: codexBin(env), mode, sessionId: info.sessionId, prompt: preamble + prompt, effort: info.effort, workspace: info.ws, runsDir, taskId,
        timeoutMs: Number(env.ORCH_RUN_TIMEOUT_MS) || 30 * 60 * 1000, graceMs: Number(env.ORCH_KILL_GRACE_MS) || 5000, model: env.ORCH_CODEX_MODEL, env });
    } catch (e) {
      await upd((s) => { s.workflowState = 'BLOCKED'; s.activeTask.lastRun.status = 'failed'; s.activeTask.blockers.push(`spawn failed: ${e.message}`); });
      throw e;
    }
    handle.onSession = (sid) => { upd((s) => { if (s.activeTask?.id === taskId) s.activeTask.codexSessionId = sid; }).catch(() => {}); };
    const finalized = handle.done.then(async (res) => {
      const changed = changedFiles(info.ws);
      await upd((s) => {
        const t = s.activeTask;
        if (!t || t.lastRun?.runId !== info.runId) return;
        t.codexSessionId = res.sessionId || t.codexSessionId;
        t.changedFiles = changed;
        Object.assign(t.lastRun, { status: res.exitCode === 0 ? 'succeeded' : 'failed', finishedAt: new Date().toISOString(), exitCode: res.exitCode,
          durationMs: res.durationMs, failureClass: res.failureClass, lastMessage: res.lastMessage, errorText: res.errorText, pid: handle.pid });
        const external = res.terminationReason && res.terminationReason !== 'timeout';
        if (external) { addEvent(s, 'codex_stopped', `terminated: ${res.terminationReason}`, taskId); return; }
        if (s.workflowState !== 'CODEX_EXECUTING') { addEvent(s, 'codex_stopped', `state changed externally to ${s.workflowState}; not overriding`, taskId); return; }
        let next;
        if (res.exitCode === 0) { next = 'REVIEW_PENDING'; t.owner = 'claude'; t.nextAction = 'Claude: review changed files and call orchestrator_record_review.'; }
        else if (res.failureClass === 'usage_limit' || res.failureClass === 'auth') {
          next = 'CLAUDE_EXECUTING'; t.owner = 'claude'; s.codexUnavailable = true;
          t.blockers.push(`codex ${res.failureClass}: ${res.errorText.slice(0, 200)}`);
          t.nextAction = 'Codex unavailable. Claude takes over implementation (session id and partial changes preserved). Never switch to API keys automatically.';
        } else {
          next = 'BLOCKED'; t.owner = 'claude';
          t.blockers.push(`codex ${res.failureClass}: ${res.errorText.slice(0, 200)}`);
          t.nextAction = 'Claude: inspect run log, then resume, re-authorize, or take over.';
        }
        s.workflowState = next;
        setQueueStatus(s, taskId, next === 'CLAUDE_EXECUTING' ? 'IN_PROGRESS' : next);
        addEvent(s, 'codex_finished', `exit ${res.exitCode} class ${res.failureClass || 'none'} -> ${next}`, taskId);
      });
    }).catch((e) => { process.stderr.write(`finalizer error: ${e.message}\n`); }).finally(() => { core.run = null; });
    core.run = { runId: info.runId, taskId, handle, finalized };
    await upd((s) => { if (s.activeTask?.lastRun?.runId === info.runId) s.activeTask.lastRun.pid = handle.pid; });
    return { runId: info.runId, taskId, state: 'CODEX_EXECUTING', mode };
  }

  async function stopSleep(reason, s) {
    if (core.caff) { try { core.caff.kill('SIGTERM'); } catch { /* gone */ } core.caff = null; }
    else if (s.sleep.caffeinatePid) await killVerified(s.sleep.caffeinatePid, 'caffeinate');
    Object.assign(s.sleep, { active: false, paused: false, caffeinatePid: null, endedAt: new Date().toISOString(), endedReason: reason });
  }

  const queueCounts = (s) => s.queue.reduce((a, q) => { a[q.status] = (a[q.status] || 0) + 1; return a; }, {});
  const remainingMin = (s) => (s.sleep.active ? Math.max(0, (Date.parse(s.sleep.startedAt) + s.sleep.budgetMinutes * 60000 - Date.now()) / 60000) : null);

  // ---------- lifecycle ----------
  core.recover = async () => {
    await upd(async (s) => {
      if (s.workflowState === 'CODEX_EXECUTING') {
        const t = s.activeTask;
        if (t?.lastRun) { await killVerified(t.lastRun.pid, path.basename(codexBin(env))); t.lastRun.status = 'interrupted'; }
        checkpoint(t);
        s.workflowState = 'PAUSED_WAITING_FOR_CLAUDE';
        if (t) { t.nextAction = 'Recovered after server restart; Claude must call orchestrator_resume or takeover.'; t.blockers.push('server restarted while Codex was executing'); if (t.id) setQueueStatus(s, t.id, 'PAUSED_WAITING_FOR_CLAUDE'); }
        addEvent(s, 'recovered', 'stale CODEX_EXECUTING -> PAUSED_WAITING_FOR_CLAUDE', t?.id);
      }
      if (s.sleep.active) { await stopSleep('server-restart', s); addEvent(s, 'sleep_ended', 'sleep mode ended by server restart; restart explicitly'); }
    });
  };

  core.onClientGone = async () => {
    const running = !!core.run;
    await stopRun('client-gone');
    await upd(async (s) => {
      if (s.sleep.active) await stopSleep('client-gone', s);
      if (running || s.workflowState === 'CODEX_EXECUTING') {
        checkpoint(s.activeTask);
        s.workflowState = 'PAUSED_WAITING_FOR_CLAUDE';
        if (s.activeTask) { s.activeTask.nextAction = 'Claude session ended during a run. Call orchestrator_resume to reauthorize.'; s.activeTask.blockers.push('claude session closed (stdin EOF)'); setQueueStatus(s, s.activeTask.id, 'PAUSED_WAITING_FOR_CLAUDE'); }
        addEvent(s, 'paused', 'stdin closed: Codex terminated, paused', s.activeTask?.id);
      }
    });
  };

  // State unreadable or tampered while a run is live: kill the run, quarantine the bad file, pause (fail closed).
  async function failClosed(reason) {
    await stopRun('pause');
    try { if (fs.existsSync(statePath(root))) fs.renameSync(statePath(root), `${statePath(root)}.corrupt-${Date.now()}`); } catch { /* ignore */ }
    await withLock(root, async () => {
      const st = loadState(root);
      st.workflowState = 'PAUSED_WAITING_FOR_CLAUDE';
      st.codexUnavailable = st.codexUnavailable || false;
      addEvent(st, 'paused', `fail-closed: ${reason}`);
      writeStateAtomic(root, st);
    });
  }

  async function tick() {
    if (core.ticking) return;
    core.ticking = true;
    try {
      let s;
      try { s = loadState(root); } catch (e) {
        if (core.run) await failClosed(`state unreadable during run (${e.message.split('(')[0].trim()})`);
        else process.stderr.write(`tick error: ${e.message}\n`);
        return;
      }
      if (core.run) {
        const t = s.activeTask;
        if (s.workflowState !== 'CODEX_EXECUTING' || !t || t.lastRun?.runId !== core.run.runId) {
          // paused/taken over externally (e.g. CLI) or state replaced: terminate and make sure we end up paused
          await stopRun('pause');
          await upd((st) => { if (st.workflowState !== 'PAUSED_WAITING_FOR_CLAUDE') { st.workflowState = 'PAUSED_WAITING_FOR_CLAUDE'; addEvent(st, 'paused', 'state changed externally during run: Codex terminated'); } });
        } else if (!leaseOk(t)) {
          await stopRun('lease-expired');
          await upd((st) => {
            checkpoint(st.activeTask);
            st.workflowState = 'PAUSED_WAITING_FOR_CLAUDE';
            st.activeTask.nextAction = 'Lease expired during run. Claude must call orchestrator_resume.';
            st.activeTask.blockers.push('lease expired during run');
            setQueueStatus(st, st.activeTask.id, 'PAUSED_WAITING_FOR_CLAUDE');
            addEvent(st, 'paused', 'lease expired: Codex terminated', st.activeTask.id);
          });
        }
      }
      if (s.sleep.active && remainingMin(s) <= 0) {
        const running = await stopRun('budget');
        await upd(async (st) => {
          await stopSleep('budget-expired', st);
          if (running) { checkpoint(st.activeTask); st.workflowState = 'PAUSED_WAITING_FOR_CLAUDE'; }
          addEvent(st, 'sleep_ended', 'sleep budget expired');
        });
      }
    } catch (e) { process.stderr.write(`tick error: ${e.message}\n`); } finally { core.ticking = false; }
  }
  core.startSupervision = () => { core.timer = setInterval(tick, tickMs); core.timer.unref(); };
  core.tick = tick;
  core.killRunSync = () => { if (core.run?.handle?.pid) { try { process.kill(-core.run.handle.pid, 'SIGKILL'); } catch { /* gone */ } } };
  core.shutdown = async () => { clearInterval(core.timer); await stopRun('client-gone'); if (core.caff) { try { core.caff.kill('SIGTERM'); } catch { /* gone */ } } };

  // ---------- tool definitions ----------
  const tools = {};
  const def = (name, description, properties, required, handler) => { tools[name] = { name, description, inputSchema: { type: 'object', properties, required }, handler }; };
  const S = { type: 'string' }; const N = { type: 'number' };

  def('orchestrator_get_state', 'Return the full persisted orchestrator state.', {}, [], async () => loadState(root));

  def('orchestrator_authorize_task', 'CLAUDE ONLY. Authorize one task for Codex execution with a lease (<=60 min). Moves state to APPROVED_FOR_EXECUTION.',
    { taskId: S, objective: S, workspace: S, branch: S, acceptanceCriteria: { type: 'array', items: S }, effort: { type: 'string', enum: EFFORTS }, leaseMinutes: N, phase: S, planRef: S },
    ['taskId', 'objective', 'workspace', 'branch', 'acceptanceCriteria', 'effort'],
    async (a) => {
      const taskId = id(a.taskId); const objective = str(a.objective, 'objective');
      if (!Array.isArray(a.acceptanceCriteria) || !a.acceptanceCriteria.length || !a.acceptanceCriteria.every((c) => typeof c === 'string' && c.length <= 1000)) fail('acceptanceCriteria must be a non-empty array of strings');
      if (!EFFORTS.includes(a.effort)) fail(`effort must be one of ${EFFORTS}`);
      const lease = num(a.leaseMinutes, 'leaseMinutes', 0, 60, 30);
      const ws = validateWorkspace(a.workspace);
      const branch = str(a.branch, 'branch', 200);
      let current = null; let baseCommit = null;
      try { current = git(ws, ['rev-parse', '--abbrev-ref', 'HEAD']).trim(); baseCommit = git(ws, ['rev-parse', 'HEAD']).trim(); } catch { /* empty repo */ }
      if (current && current !== branch) fail(`branch mismatch: workspace is on "${current}", task says "${branch}"`);
      return upd((s) => {
        if (core.run || s.workflowState === 'CODEX_EXECUTING') fail('a Codex run is active');
        if (s.workflowState === 'PAUSED_WAITING_FOR_CLAUDE') fail('orchestrator is paused; call orchestrator_resume first');
        if (s.codexUnavailable) fail('Codex marked unavailable; call orchestrator_resume after resolving, or continue as Claude');
        if (a.phase) s.phase = str(a.phase, 'phase', 100);
        s.activeTask = { id: taskId, planRef: a.planRef || null, objective, branch, baseCommit, workspace: ws, owner: 'claude', codexSessionId: null, effort: a.effort,
          acceptanceCriteria: a.acceptanceCriteria, leaseExpiresAt: new Date(Date.now() + lease * 60000).toISOString(), changedFiles: [], verification: null,
          reviewerVerdict: null, blockers: [], nextAction: 'Call codex_execute_task before the lease expires.' };
        s.workflowState = 'APPROVED_FOR_EXECUTION';
        addEvent(s, 'authorized', `lease ${lease} min, effort ${a.effort}`, taskId);
        return { taskId, state: s.workflowState, leaseExpiresAt: s.activeTask.leaseExpiresAt, workspace: ws, baseCommit };
      });
    });

  def('codex_execute_task', 'Start Codex on the authorized task in the background. Returns immediately with runId.', { taskId: S, prompt: S }, ['taskId', 'prompt'], (a) => startRun('new', a));
  def('codex_resume_task', 'Resume the saved Codex session with a follow-up prompt. Requires an unexpired lease.', { taskId: S, prompt: S }, ['taskId', 'prompt'], (a) => startRun('resume', a));

  def('codex_get_status', 'Current workflow state, run status and lease.', {}, [], async () => {
    const s = loadState(root); const t = s.activeTask;
    return { workflowState: s.workflowState, runningInThisServer: !!core.run, codexUnavailable: s.codexUnavailable, taskId: t?.id ?? null, lastRun: t?.lastRun ?? null,
      leaseExpiresAt: t?.leaseExpiresAt ?? null, leaseRemainingSeconds: t?.leaseExpiresAt ? Math.max(0, Math.round((Date.parse(t.leaseExpiresAt) - Date.now()) / 1000)) : null, nextAction: t?.nextAction ?? null };
  });

  def('codex_get_result', 'Summary, last message, changed files (live git status), session id and failure class of the last run.', { taskId: S }, ['taskId'], async (a) => {
    const s = loadState(root); const t = s.activeTask;
    if (!t || t.id !== id(a.taskId)) fail('no such active task');
    let files = t.changedFiles || [];
    try { files = changedFiles(validateWorkspace(t.workspace)); } catch { /* use recorded */ }
    const r = t.lastRun || {};
    return { taskId: t.id, workflowState: s.workflowState, runStatus: r.status ?? null, summary: (r.lastMessage || '').slice(0, 500), lastMessage: r.lastMessage ?? '', changedFiles: files,
      sessionId: t.codexSessionId, failureClass: r.failureClass ?? null, exitCode: r.exitCode ?? null, durationMs: r.durationMs ?? null, blockers: t.blockers };
  });

  def('codex_get_session', 'Saved Codex session id for a task.', { taskId: S }, ['taskId'], async (a) => {
    const t = loadState(root).activeTask;
    if (!t || t.id !== id(a.taskId)) fail('no such active task');
    return { taskId: t.id, sessionId: t.codexSessionId, resumable: !!t.codexSessionId };
  });

  def('codex_cancel_task', 'Cancel the running Codex task (SIGTERM, then SIGKILL after grace).', { taskId: S }, ['taskId'], async (a) => {
    const taskId = id(a.taskId);
    if (!core.run || core.run.taskId !== taskId) fail('no running Codex task with that id in this server');
    await stopRun('cancel');
    return upd((s) => {
      checkpoint(s.activeTask);
      s.workflowState = 'BLOCKED'; s.activeTask.nextAction = 'Cancelled by Claude. Resume, re-authorize, or take over.';
      s.activeTask.blockers.push('cancelled by Claude'); setQueueStatus(s, taskId, 'BLOCKED');
      addEvent(s, 'cancelled', 'run cancelled', taskId);
      return { taskId, state: s.workflowState, sessionId: s.activeTask.codexSessionId, changedFiles: s.activeTask.changedFiles };
    });
  });

  def('orchestrator_pause', 'Terminate any Codex run, checkpoint, and set PAUSED_WAITING_FOR_CLAUDE.', { reason: S }, ['reason'], (a) => pause(str(a.reason, 'reason', 500)));

  def('orchestrator_resume', 'Explicit reauthorization after a pause or Codex-unavailable state; grants a fresh lease.', { leaseMinutes: N }, [], async (a) => {
    const lease = num(a.leaseMinutes, 'leaseMinutes', 0, 60, 30);
    return upd((s) => {
      if (s.workflowState !== 'PAUSED_WAITING_FOR_CLAUDE' && !s.codexUnavailable) fail('nothing to resume: orchestrator is not paused and Codex is available');
      if (core.run) fail('a Codex run is active');
      s.codexUnavailable = false; s.sleep.paused = false;
      const t = s.activeTask;
      if (t) { t.leaseExpiresAt = new Date(Date.now() + lease * 60000).toISOString(); t.owner = 'claude'; t.nextAction = 'Resumed. Use codex_resume_task or codex_execute_task within the lease.'; s.workflowState = 'APPROVED_FOR_EXECUTION'; }
      else s.workflowState = 'IDLE';
      addEvent(s, 'resumed', `lease ${lease} min`, t?.id);
      return { workflowState: s.workflowState, leaseExpiresAt: t?.leaseExpiresAt ?? null };
    });
  });

  def('orchestrator_record_review', 'CLAUDE ONLY. Record the independent review verdict for the active task.', { taskId: S, verdict: { type: 'string', enum: ['APPROVED', 'CHANGES_REQUIRED', 'BLOCKED'] }, notes: S }, ['taskId', 'verdict'], async (a) => {
    const taskId = id(a.taskId);
    if (!['APPROVED', 'CHANGES_REQUIRED', 'BLOCKED'].includes(a.verdict)) fail('invalid verdict');
    return upd((s) => {
      const t = s.activeTask;
      if (!t || t.id !== taskId) fail('no such active task');
      if (s.workflowState === 'CODEX_EXECUTING') fail('cannot review while Codex is executing');
      t.reviewerVerdict = { verdict: a.verdict, notes: String(a.notes || '').slice(0, 2000), at: new Date().toISOString() };
      let st = { APPROVED: 'VERIFIED', CHANGES_REQUIRED: 'CHANGES_REQUIRED', BLOCKED: 'BLOCKED' }[a.verdict];
      const q = setQueueStatus(s, taskId, st);
      if (q === 'BLOCKED' && st === 'CHANGES_REQUIRED') st = 'BLOCKED';
      s.workflowState = st;
      t.nextAction = st === 'VERIFIED' ? 'Claude may commit/push approved branch per policy; merge needs owner approval.' : st === 'CHANGES_REQUIRED' ? 'Fix via codex_resume_task or takeover.' : 'Blocked; see blockers.';
      addEvent(s, 'review', `${a.verdict} -> ${st}`, taskId);
      return { taskId, verdict: a.verdict, workflowState: st, queueStatus: q };
    });
  });

  def('orchestrator_takeover', 'Claude takes over implementation: stops any Codex run, preserves session id and partial changes.', { taskId: S }, [], async () => {
    await stopRun('takeover');
    return upd((s) => {
      const t = s.activeTask; if (!t) fail('no active task');
      checkpoint(t); t.owner = 'claude'; s.workflowState = 'CLAUDE_EXECUTING';
      t.nextAction = 'Claude implementing; Codex session id preserved for later resume.';
      setQueueStatus(s, t.id, 'IN_PROGRESS');
      addEvent(s, 'takeover', 'Claude took over', t.id);
      return { taskId: t.id, state: s.workflowState, sessionId: t.codexSessionId, changedFiles: t.changedFiles };
    });
  });

  // ---------- queue / sleep ----------
  def('queue_add', 'Add a Sleep Mode task. Restricted or non-owner-approved items are stored as DEFERRED_FOR_HUMAN_APPROVAL.',
    { id: S, phase: S, priority: N, objective: S, scope: S, dependencies: { type: 'array', items: S }, subBrain: S, executor: { type: 'string', enum: ['codex', 'claude'] }, acceptanceCriteria: { type: 'array', items: S }, ownerApproved: { type: 'boolean' } },
    ['id', 'phase', 'objective', 'acceptanceCriteria'],
    async (a) => {
      const item = { id: id(a.id, 'id'), phase: str(a.phase, 'phase', 100), priority: num(a.priority, 'priority', -1e6, 1e6, 100), objective: str(a.objective, 'objective'), scope: String(a.scope || '').slice(0, 2000),
        dependencies: (a.dependencies || []).map((d) => id(d, 'dependency')), subBrain: String(a.subBrain || '').slice(0, 50), executor: a.executor === 'claude' ? 'claude' : 'codex',
        acceptanceCriteria: Array.isArray(a.acceptanceCriteria) && a.acceptanceCriteria.length ? a.acceptanceCriteria.map(String) : fail('acceptanceCriteria required'),
        status: 'READY', attempts: 0, verification: null, blockers: [], evidence: [] };
      if (isRestricted(item)) { item.status = 'DEFERRED_FOR_HUMAN_APPROVAL'; item.blockers.push('restricted operation keyword: needs explicit owner approval'); }
      else if (a.ownerApproved !== true) { item.status = 'DEFERRED_FOR_HUMAN_APPROVAL'; item.blockers.push('phase/task not marked ownerApproved'); }
      return upd((s) => {
        if (s.queue.some((q) => q.id === item.id)) fail('queue id already exists');
        s.queue.push(item); addEvent(s, 'queued', `${item.status}`, item.id);
        return { id: item.id, status: item.status, blockers: item.blockers };
      });
    });

  def('queue_list', 'List queue items, optionally filtered by status.', { status: S }, [], async (a) => loadState(root).queue.filter((q) => !a.status || q.status === a.status));

  def('queue_update', 'Update a queue item (status, verification, blockers, evidence). Un-deferring requires ownerApprovalRef.',
    { id: S, status: S, verification: S, blockers: { type: 'array', items: S }, evidence: { type: 'array', items: S }, ownerApprovalRef: S }, ['id'],
    async (a) => upd((s) => {
      const it = s.queue.find((q) => q.id === a.id); if (!it) fail('unknown queue id');
      if (a.verification !== undefined) it.verification = String(a.verification).slice(0, 2000);
      if (a.blockers) it.blockers = a.blockers.map(String);
      if (a.evidence) it.evidence = [...it.evidence, ...a.evidence.map((e) => String(e).slice(0, 1000))];
      if (a.status !== undefined) {
        if (!QUEUE_STATUSES.includes(a.status)) fail(`invalid status; one of ${QUEUE_STATUSES}`);
        if (it.status === 'DEFERRED_FOR_HUMAN_APPROVAL' && a.status !== 'DEFERRED_FOR_HUMAN_APPROVAL' && !(typeof a.ownerApprovalRef === 'string' && a.ownerApprovalRef.trim())) fail('ownerApprovalRef required to leave DEFERRED_FOR_HUMAN_APPROVAL');
        if (a.status === 'COMPLETED' && !(it.verification || it.evidence.length)) fail('COMPLETED requires recorded verification or evidence');
        if (it.status === 'DEFERRED_FOR_HUMAN_APPROVAL' && a.ownerApprovalRef) it.evidence.push(`owner approval: ${String(a.ownerApprovalRef).slice(0, 300)}`);
        it.status = it.status === 'DEFERRED_FOR_HUMAN_APPROVAL' ? 'READY' : it.status; // lift the defer guard so setQueueStatus applies the requested status
        setQueueStatus(s, it.id, a.status);
      }
      addEvent(s, 'queue_update', `${it.status}`, it.id);
      return it;
    }));

  def('queue_next', 'Claim the next READY item (priority asc, dependencies satisfied). Only while Sleep Mode is active, not paused, within budget.', {}, [], async () => upd((s) => {
    if (!s.sleep.active) return { task: null, reason: 'sleep mode not active' };
    if (s.sleep.paused || s.workflowState === 'PAUSED_WAITING_FOR_CLAUDE') return { task: null, reason: 'paused' };
    if (remainingMin(s) <= 0) return { task: null, reason: 'budget expired' };
    const done = new Set(s.queue.filter((q) => ['COMPLETED', 'VERIFIED'].includes(q.status)).map((q) => q.id));
    const cands = s.queue.map((q, i) => ({ q, i })).filter(({ q }) => q.status === 'READY' && q.dependencies.every((d) => done.has(d)) && !(s.codexUnavailable && q.executor === 'codex'))
      .sort((x, y) => x.q.priority - y.q.priority || x.i - y.i);
    if (!cands.length) return { task: null, reason: 'no ready items with satisfied dependencies' };
    const it = cands[0].q; it.status = 'IN_PROGRESS'; addEvent(s, 'queue_claim', 'claimed', it.id);
    return { task: it };
  }));

  def('sleep_start', 'Start Sleep Mode: caffeinate (bounded by budget, tied to this server pid), records start time and budget.', { budgetMinutes: N, maxRetries: N }, [], async (a) => {
    const budget = num(a.budgetMinutes, 'budgetMinutes', 0, 1440, 480);
    const retries = a.maxRetries === undefined ? 2 : (Number.isInteger(a.maxRetries) && a.maxRetries >= 0 && a.maxRetries <= 5 ? a.maxRetries : fail('maxRetries must be an integer 0..5'));
    if (loadState(root).sleep.active) fail('sleep mode already active');
    const bin = env.CAFFEINATE_BIN || 'caffeinate';
    // Keep-awake is best effort and macOS-only: if unavailable, run without it and say so (never fake it).
    let child = null; let reason = null;
    try {
      child = spawn(bin, ['-i', '-t', String(Math.max(1, Math.ceil(budget * 60))), '-w', String(process.pid)], { stdio: 'ignore' });
      await new Promise((res, rej) => { child.once('spawn', res); child.once('error', rej); });
      child.on('error', () => {}); child.unref(); core.caff = child;
    } catch (e) { child = null; reason = `keep-awake unavailable (${bin}: ${e.code || e.message}); the machine may sleep and stop work`; }
    return upd((s) => {
      s.sleep = { active: true, paused: false, startedAt: new Date().toISOString(), budgetMinutes: budget, maxRetries: retries, caffeinatePid: child ? child.pid : null,
        keepAwake: !!child, keepAwakeReason: reason };
      addEvent(s, 'sleep_started', `budget ${budget} min, retries ${retries}, keepAwake ${!!child}`);
      return s.sleep;
    });
  });

  def('sleep_status', 'Sleep Mode status, remaining budget and queue counts.', {}, [], async () => {
    const s = loadState(root);
    return { ...s.sleep, remainingMinutes: remainingMin(s), workflowState: s.workflowState, codexUnavailable: s.codexUnavailable, queueCounts: queueCounts(s),
      keepAwake: !!s.sleep.keepAwake, keepAwakeReason: s.sleep.keepAwakeReason ?? null, caffeinateAlive: s.sleep.caffeinatePid ? psCommand(s.sleep.caffeinatePid).length > 0 : false };
  });
  def('sleep_pause', 'Pause Sleep Mode (also pauses the orchestrator).', { reason: S }, [], async (a) => { await upd((s) => { s.sleep.paused = true; }); return pause(a.reason || 'sleep paused'); });
  def('sleep_resume', 'Resume Sleep Mode with a fresh lease.', { leaseMinutes: N }, [], async (a) => {
    const lease = num(a.leaseMinutes, 'leaseMinutes', 0, 60, 30);
    return upd((s) => {
      if (!s.sleep.active) fail('sleep mode not active');
      s.sleep.paused = false; s.codexUnavailable = false;
      const t = s.activeTask;
      if (s.workflowState === 'PAUSED_WAITING_FOR_CLAUDE') { s.workflowState = t ? 'APPROVED_FOR_EXECUTION' : 'IDLE'; if (t) { t.leaseExpiresAt = new Date(Date.now() + lease * 60000).toISOString(); t.owner = 'claude'; } }
      addEvent(s, 'sleep_resumed', `lease ${lease} min`);
      return { sleep: s.sleep, workflowState: s.workflowState };
    });
  });
  def('sleep_stop', 'Stop Sleep Mode and kill caffeinate (normal system sleep restored).', {}, [], async () => upd(async (s) => { await stopSleep('stopped', s); addEvent(s, 'sleep_stopped', 'stopped by Claude'); return s.sleep; }));

  def('morning_report', 'Structured summary built only from recorded state and git log since sleep start.', {}, [], async () => {
    const s = loadState(root);
    let commits = []; let gitNote = null;
    if (s.sleep.startedAt) {
      try { commits = git(root, ['log', `--since=${s.sleep.startedAt}`, '--format=%h %s']).split('\n').filter(Boolean); } catch (e) { gitNote = `git log unavailable: ${e.message.split('\n')[0]}`; }
    } else gitNote = 'no sleep session recorded';
    const by = (st) => s.queue.filter((q) => q.status === st).map((q) => ({ id: q.id, phase: q.phase, verification: q.verification, evidence: q.evidence, blockers: q.blockers, attempts: q.attempts }));
    return { generatedAt: new Date().toISOString(), sleep: s.sleep, keepAwake: !!s.sleep.keepAwake, keepAwakeReason: s.sleep.keepAwakeReason ?? (s.sleep.startedAt ? null : 'no sleep session recorded'), workflowState: s.workflowState, codexUnavailable: s.codexUnavailable, queueCounts: queueCounts(s),
      completed: by('COMPLETED'), verified: by('VERIFIED'), reviewPending: by('REVIEW_PENDING'), blocked: by('BLOCKED'), deferredForHumanApproval: by('DEFERRED_FOR_HUMAN_APPROVAL'),
      pausedWaitingForClaude: by('PAUSED_WAITING_FOR_CLAUDE'), inProgress: by('IN_PROGRESS'), ready: by('READY'),
      activeTask: s.activeTask ? { id: s.activeTask.id, owner: s.activeTask.owner, changedFiles: s.activeTask.changedFiles, verdict: s.activeTask.reviewerVerdict, blockers: s.activeTask.blockers, nextAction: s.activeTask.nextAction } : null,
      commitsSinceSleepStart: commits, gitNote, recentEvents: s.events.slice(-20),
      note: 'Built only from recorded orchestrator state and git history. Claude/Codex quota and token usage are not observable and are not reported.' };
  });

  core.tools = tools;
  core.call = (name, args = {}) => (tools[name] ? tools[name].handler(args || {}) : Promise.reject(new Error(`unknown tool ${name}`)));
  return core;
}
