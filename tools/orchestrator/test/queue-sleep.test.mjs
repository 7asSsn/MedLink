import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
const hasCaffeinate = spawnSync('sh', ['-c', 'command -v caffeinate']).status === 0;
import { tempRepo, startServer, readState, waitFor, pidAlive, sleep } from './helpers.mjs';

const item = (id, over = {}) => ({ id, phase: 'P1', objective: `implement ${id}`, acceptanceCriteria: ['works'], ownerApproved: true, ...over });

test('11 queue progression, priorities, dependencies, bounded retries, deferral of restricted items', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  assert.equal((await srv.ok('queue_add', item('a', { priority: 2 }))).status, 'READY');
  await srv.ok('queue_add', item('b', { priority: 1, dependencies: ['a'] }));
  await srv.ok('queue_add', item('c', { priority: 3 }));
  const dep = await srv.ok('queue_add', item('d', { objective: 'deploy to production' }));
  assert.equal(dep.status, 'DEFERRED_FOR_HUMAN_APPROVAL');
  assert.equal((await srv.ok('queue_add', item('e', { ownerApproved: false }))).status, 'DEFERRED_FOR_HUMAN_APPROVAL');
  assert.equal((await srv.ok('queue_add', item('f', { objective: 'change consent rule wording' }))).status, 'DEFERRED_FOR_HUMAN_APPROVAL');
  assert.match((await srv.call('queue_add', item('a'))).text, /already exists/);
  assert.equal((await srv.ok('queue_next')).task, null, 'no claims before sleep starts');
  await srv.ok('sleep_start', { budgetMinutes: 10, maxRetries: 1 });
  assert.equal((await srv.ok('queue_next')).task.id, 'a', 'b waits for dependency a; a has lower priority number than c? a=2<c=3');
  assert.equal((await srv.ok('queue_next')).task.id, 'c');
  assert.equal((await srv.ok('queue_next')).task, null);
  // completion requires evidence; deferral exit requires owner approval ref
  assert.match((await srv.call('queue_update', { id: 'a', status: 'COMPLETED' })).text, /verification or evidence/);
  assert.match((await srv.call('queue_update', { id: 'd', status: 'READY' })).text, /ownerApprovalRef/);
  await srv.ok('queue_update', { id: 'a', status: 'COMPLETED', verification: 'node --test: 3 passed', evidence: ['reviewer APPROVED'] });
  assert.equal((await srv.ok('queue_next')).task.id, 'b', 'dependency satisfied');
  // bounded retries: maxRetries=1 -> 1st CHANGES_REQUIRED ok, 2nd -> BLOCKED
  assert.equal((await srv.ok('queue_update', { id: 'c', status: 'CHANGES_REQUIRED' })).status, 'CHANGES_REQUIRED');
  assert.equal((await srv.ok('queue_update', { id: 'c', status: 'CHANGES_REQUIRED' })).status, 'BLOCKED');
  // owner-approved un-defer works (positive control)
  assert.equal((await srv.ok('queue_update', { id: 'e', status: 'READY', ownerApprovalRef: 'owner msg 2026-12-11' })).status, 'READY');
  assert.equal((await srv.ok('queue_list', { status: 'DEFERRED_FOR_HUMAN_APPROVAL' })).length, 2);
  // paused sleep hands out nothing
  await srv.ok('sleep_pause', { reason: 'test' });
  assert.equal((await srv.ok('queue_next')).reason, 'paused');
  await srv.ok('sleep_resume', {});
  assert.equal((await srv.ok('queue_next')).task.id, 'e');
  await srv.ok('sleep_stop'); await srv.close();
});

test('12 sleep_start/stop manages caffeinate; budget expiry stops it; client gone cleans up', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  const s = await srv.ok('sleep_start', { budgetMinutes: 5, maxRetries: 2 });
  assert.ok(pidAlive(s.caffeinatePid));
  assert.match((await srv.call('sleep_start', {})).text, /already active/);
  const st = await srv.ok('sleep_status');
  assert.equal(st.active, true); assert.ok(st.remainingMinutes > 4.5 && st.remainingMinutes <= 5); assert.equal(st.caffeinateAlive, true);
  await srv.ok('sleep_stop');
  await waitFor(() => !pidAlive(s.caffeinatePid));
  assert.equal(readState(root).sleep.active, false); assert.equal(readState(root).sleep.endedReason, 'stopped');
  // budget expiry (0.02 min = 1.2 s)
  const e = await srv.ok('sleep_start', { budgetMinutes: 0.02 });
  await waitFor(() => readState(root).sleep.active === false, 6000);
  assert.equal(readState(root).sleep.endedReason, 'budget-expired');
  await waitFor(() => !pidAlive(e.caffeinatePid));
  assert.equal((await srv.ok('queue_next')).reason, 'sleep mode not active');
  // validation
  assert.match((await srv.call('sleep_start', { budgetMinutes: 5000 })).text, /budgetMinutes/);
  assert.match((await srv.call('sleep_start', { maxRetries: 9 })).text, /maxRetries/);
  // budget expiry while Codex runs -> terminated + paused
  await srv.ok('orchestrator_authorize_task', { taskId: 't1', objective: 'o', workspace: root, branch: 'main', acceptanceCriteria: ['x'], effort: 'low' });
  const b = await srv.ok('sleep_start', { budgetMinutes: 0.03 });
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  await waitFor(async () => (await srv.ok('codex_get_status')).workflowState === 'PAUSED_WAITING_FOR_CLAUDE', 8000);
  await waitFor(() => !pidAlive(b.caffeinatePid));
  // stdin close while sleeping kills caffeinate
  await srv.ok('orchestrator_resume', {});
  const c = await srv.ok('sleep_start', { budgetMinutes: 5 });
  await srv.close();
  await waitFor(() => !pidAlive(c.caffeinatePid));
  assert.equal(readState(root).sleep.active, false);
});

test('13 morning_report contains only recorded data', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  const empty = await srv.ok('morning_report');
  assert.equal(empty.gitNote, 'no sleep session recorded'); assert.deepEqual(empty.commitsSinceSleepStart, []); assert.deepEqual(empty.queueCounts, {});
  await srv.ok('queue_add', item('a')); await srv.ok('queue_add', item('b')); await srv.ok('queue_add', item('x', { objective: 'merge PR to main' }));
  await sleep(1100); // git --since has 1 s granularity: keep the init commit strictly before sleep start
  await srv.ok('sleep_start', { budgetMinutes: 5 });
  await sleep(1100);
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'recorded-commit'], { cwd: root });
  await srv.ok('queue_update', { id: 'a', status: 'COMPLETED', verification: '2 tests passed', evidence: ['review APPROVED'] });
  await srv.ok('queue_update', { id: 'b', status: 'BLOCKED', blockers: ['needs owner decision'] });
  const r = await srv.ok('morning_report');
  assert.deepEqual(r.queueCounts, { COMPLETED: 1, BLOCKED: 1, DEFERRED_FOR_HUMAN_APPROVAL: 1 });
  assert.equal(r.completed[0].verification, '2 tests passed'); assert.deepEqual(r.blocked[0].blockers, ['needs owner decision']);
  assert.deepEqual(r.deferredForHumanApproval.map((x) => x.id), ['x']);
  assert.equal(r.commitsSinceSleepStart.length, 1); assert.match(r.commitsSinceSleepStart[0], /recorded-commit/);
  assert.equal(r.sleep.budgetMinutes, 5);
  assert.match(r.note, /not observable/);
  assert.deepEqual(Object.keys(r).sort(), ['activeTask', 'blocked', 'codexUnavailable', 'commitsSinceSleepStart', 'completed', 'deferredForHumanApproval', 'generatedAt', 'gitNote', 'inProgress', 'keepAwake', 'keepAwakeReason', 'note', 'pausedWaitingForClaude', 'queueCounts', 'ready', 'recentEvents', 'reviewPending', 'sleep', 'verified', 'workflowState'], 'no unrecorded fields');
  assert.deepEqual(r.ready, []); assert.deepEqual(r.inProgress, []);
  await srv.ok('sleep_stop'); await srv.close();
});

test('12b keep-awake unavailable: Sleep Mode still starts, reports keepAwake false with a reason (never faked)', { timeout: 60000 }, async () => {
  const root = tempRepo(); const srv = startServer(root, { CAFFEINATE_BIN: '/nonexistent/caffeinate' }); await srv.init();
  const s = await srv.ok('sleep_start', { budgetMinutes: 5 });
  assert.equal(s.active, true); assert.equal(s.keepAwake, false); assert.equal(s.caffeinatePid, null); assert.match(s.keepAwakeReason, /unavailable/);
  const st = await srv.ok('sleep_status');
  assert.equal(st.keepAwake, false); assert.match(st.keepAwakeReason, /unavailable/); assert.equal(st.caffeinateAlive, false);
  const r = await srv.ok('morning_report');
  assert.equal(r.keepAwake, false); assert.match(r.keepAwakeReason, /unavailable/);
  await srv.ok('sleep_stop'); await srv.close();
});

test('12c real caffeinate (skipped when caffeinate is not installed)', { timeout: 60000, skip: !hasCaffeinate }, async () => {
  const root = tempRepo(); const srv = startServer(root, { CAFFEINATE_BIN: 'caffeinate' }); await srv.init();
  const s = await srv.ok('sleep_start', { budgetMinutes: 5 });
  assert.equal(s.keepAwake, true); assert.ok(pidAlive(s.caffeinatePid));
  await srv.ok('sleep_stop'); await waitFor(() => !pidAlive(s.caffeinatePid));
  await srv.close();
});
