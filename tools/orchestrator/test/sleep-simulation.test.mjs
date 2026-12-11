// End-to-end Sleep Mode simulation: mock Codex, temp repo, temp state dir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, tempRepo, waitFor, readState } from './helpers.mjs';

test('Sleep Mode end-to-end simulation (queue, review, failover, fail-closed, budget, report)', { timeout: 120000 }, async () => {
  const log = [];
  const check = (name, cond, detail = '') => { log.push(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };
  const root = tempRepo();
  let srv = startServer(root);
  await srv.init();
  const refused = (r) => r.isError || !r.data?.task;
  const taskOf = (d) => d?.task?.id;
  const done = async (taskId) => waitFor(async () => { const s = await srv.ok('codex_get_status', { taskId }); return s.running === false || s.lastRun?.status && s.lastRun.status !== 'running' ? s : null; }, 15000);

  // 1. Queue: approved, restricted and unapproved items
  await srv.ok('queue_add', { id: 'T1', phase: 'sim', priority: 1, objective: 'Add a synthetic greeting file', scope: 'temp repo only', acceptanceCriteria: ['file exists'], ownerApproved: true });
  await srv.ok('queue_add', { id: 'T2', phase: 'sim', priority: 2, objective: 'Add a synthetic notes file', scope: 'temp repo only', acceptanceCriteria: ['file exists'], ownerApproved: true });
  await srv.ok('queue_add', { id: 'T3', phase: 'sim', priority: 3, objective: 'Deploys hosting to production', scope: 'release', acceptanceCriteria: ['live'], ownerApproved: true });
  await srv.ok('queue_add', { id: 'T4', phase: 'sim', priority: 4, objective: 'Add a synthetic readme', scope: 'temp repo only', acceptanceCriteria: ['file exists'] });
  const q = await srv.ok('queue_list', {});
  const st = Object.fromEntries((q.queue ?? q).map((i) => [i.id, i.status]));
  check('restricted item deferred despite ownerApproved', st.T3 === 'DEFERRED_FOR_HUMAN_APPROVAL', JSON.stringify(st));
  check('unapproved item deferred', st.T4 === 'DEFERRED_FOR_HUMAN_APPROVAL');
  check('queue_next refused before sleep_start', refused(await srv.call('queue_next', {})));

  await srv.ok('sleep_start', { budgetMinutes: 30, maxRetries: 2 });
  const auth = (taskId) => srv.ok('orchestrator_authorize_task', { taskId, objective: `sim ${taskId}`, workspace: root, branch: 'main', acceptanceCriteria: ['file exists'], effort: 'low', leaseMinutes: 5 });

  // 2. Happy path with independent review and a correction round
  const n1 = await srv.ok('queue_next', {});
  check('queue_next picks T1 first', taskOf(n1) === 'T1', JSON.stringify(n1).slice(0, 120));
  await auth('T1');
  await srv.ok('codex_execute_task', { taskId: 'T1', prompt: 'MOCK:success create greeting' });
  await done('T1');
  await srv.ok('orchestrator_record_review', { taskId: 'T1', verdict: 'CHANGES_REQUIRED', notes: 'sim: tighten wording' });
  check('changes required recorded', readState(root).workflowState === 'CHANGES_REQUIRED', readState(root).workflowState);
  await srv.ok('codex_resume_task', { taskId: 'T1', prompt: 'MOCK:success fix wording' });
  await done('T1');
  await srv.ok('orchestrator_record_review', { taskId: 'T1', verdict: 'APPROVED', notes: 'sim ok' });
  await srv.ok('queue_update', { id: 'T1', status: 'COMPLETED', verification: 'mock run + review', evidence: ['sim'] });
  check('T1 verified and completed', readState(root).queue.find((i) => i.id === 'T1').status === 'COMPLETED');

  // 3. Codex usage limit -> Claude takeover
  const n2 = await srv.ok('queue_next', {});
  check('queue_next picks T2', taskOf(n2) === 'T2');
  await auth('T2');
  await srv.ok('codex_execute_task', { taskId: 'T2', prompt: 'MOCK:usage' });
  await done('T2');
  check('usage limit -> CLAUDE_EXECUTING', readState(root).workflowState === 'CLAUDE_EXECUTING', readState(root).workflowState);
  check('codex session id preserved', !!readState(root).activeTask?.codexSessionId);
  await srv.ok('orchestrator_takeover', { taskId: 'T2' });
  fs.writeFileSync(path.join(root, 'notes.txt'), 'synthetic notes by Claude\n');
  await srv.ok('orchestrator_record_review', { taskId: 'T2', verdict: 'APPROVED', notes: 'claude takeover sim' });
  await srv.ok('queue_update', { id: 'T2', status: 'COMPLETED', verification: 'claude takeover', evidence: ['notes.txt'] });
  const n3 = await srv.call('queue_next', {});
  check('no further READY items (restricted/unapproved stay deferred)', refused(n3), n3.text.slice(0, 120));

  // 4. Claude loss mid-run -> Codex killed, paused, reauthorization required
  await srv.ok('queue_add', { id: 'T5', phase: 'sim', priority: 5, objective: 'Long synthetic task', scope: 'temp repo only', acceptanceCriteria: ['done'], ownerApproved: true });
  check('new Codex work refused while Codex marked unavailable', (await srv.call('orchestrator_authorize_task', { taskId: 'T5', objective: 'sim T5', workspace: root, branch: 'main', acceptanceCriteria: ['done'], effort: 'low', leaseMinutes: 5 })).isError);
  await srv.ok('orchestrator_resume', { leaseMinutes: 5 }); // Claude deliberately reauthorizes Codex (simulated limit reset)
  await auth('T5');
  const pidFile = path.join(root, '..', `mockpid-${Date.now()}`);
  await srv.close();
  srv = startServer(root, { MOCK_PID_FILE: pidFile }); await srv.init();
  check('restart keeps state', readState(root).workflowState === 'APPROVED_FOR_EXECUTION', readState(root).workflowState);
  await srv.ok('codex_execute_task', { taskId: 'T5', prompt: 'MOCK:ignoreterm' });
  await waitFor(() => fs.existsSync(pidFile) ? true : null, 8000);
  const mockPid = Number(fs.readFileSync(pidFile, 'utf8'));
  srv.child.kill('SIGKILL'); // simulate abrupt loss of the supervising Claude-side server
  const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
  await waitFor(() => (alive(mockPid) ? null : true), 15000).catch(() => {});
  check('Codex child killed after supervisor loss', !alive(mockPid), `pid ${mockPid}`);
  srv = startServer(root); await srv.init();
  check('recovered state is PAUSED_WAITING_FOR_CLAUDE', readState(root).workflowState === 'PAUSED_WAITING_FOR_CLAUDE', readState(root).workflowState);
  check('execution refused until reauthorization', (await srv.call('codex_execute_task', { taskId: 'T5', prompt: 'MOCK:success' })).isError);
  await srv.ok('orchestrator_resume', { leaseMinutes: 5 });
  await srv.ok('codex_execute_task', { taskId: 'T5', prompt: 'MOCK:success finish' });
  await done('T5');
  check('runs again after explicit resume', readState(root).activeTask?.lastRun?.status !== 'running');

  // 5. Pause/resume and budget limit
  check('supervisor loss ended Sleep Mode (explicit restart required)', readState(root).sleep.active === false, readState(root).sleep.endedReason);
  await srv.ok('sleep_start', { budgetMinutes: 30, maxRetries: 2 });
  await srv.ok('sleep_pause', {});
  check('queue_next refused while paused', refused(await srv.call('queue_next', {})));
  await srv.ok('sleep_resume', { leaseMinutes: 5 });
  await srv.ok('sleep_stop', {});
  await srv.ok('sleep_start', { budgetMinutes: 0, maxRetries: 1 });
  await srv.ok('queue_add', { id: 'T6', phase: 'sim', priority: 6, objective: 'Synthetic after budget', scope: 'temp', acceptanceCriteria: ['x'], ownerApproved: true });
  check('budget exhausted blocks new work', refused(await srv.call('queue_next', {})));

  // 6. Morning report from recorded state only
  const report = await srv.ok('morning_report', {});
  const r = JSON.stringify(report);
  check('morning report lists completed T1/T2', r.includes('T1') && r.includes('T2'));
  check('morning report lists deferred T3/T4', r.includes('T3') && r.includes('T4'));
  await srv.ok('sleep_stop', {});
  await srv.close();
  fs.rmSync(root, { recursive: true, force: true });
  const failed = log.filter((l) => !l.startsWith('PASS'));
  assert.deepEqual(failed, [], failed.join('\n'));
  assert.equal(log.length, 21);
});
