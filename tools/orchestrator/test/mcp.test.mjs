import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { tempRepo, stateDirFor, startServer, readState, writeStateRaw, waitFor, authArgs, pidAlive, sleep } from './helpers.mjs';

const finished = (srv) => waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.workflowState !== 'CODEX_EXECUTING' ? s : null; });

test('1 MCP handshake and tools/list', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root);
  const init = await srv.init();
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.equal(init.result.serverInfo.name, 'medlink-orchestrator');
  assert.ok(init.result.capabilities.tools);
  const list = await srv.rpc('tools/list', {});
  const names = list.result.tools.map((t) => t.name);
  for (const n of ['orchestrator_get_state', 'orchestrator_authorize_task', 'codex_execute_task', 'codex_get_status', 'codex_get_result', 'codex_cancel_task', 'codex_resume_task', 'codex_get_session',
    'orchestrator_pause', 'orchestrator_resume', 'orchestrator_record_review', 'orchestrator_takeover', 'queue_add', 'queue_list', 'queue_update', 'sleep_start', 'sleep_status', 'sleep_pause', 'sleep_resume', 'sleep_stop', 'morning_report']) assert.ok(names.includes(n), n);
  assert.ok(!names.some((n) => /merge|deploy|push|commit/.test(n)), 'no restricted tools exposed');
  for (const t of list.result.tools) assert.equal(t.inputSchema.type, 'object');
  assert.equal((await srv.rpc('nope', {})).error.code, -32601);
  assert.deepEqual((await srv.rpc('ping', {})).result, {});
  await srv.close();
});

test('2 authorize -> execute -> result with session id and changed files; review', { timeout: 90000 }, async () => {
  const root = tempRepo(); const argvLog = path.join(root, '..', `argv-${path.basename(root)}.log`);
  const srv = startServer(root, { MOCK_ARGV_LOG: argvLog }); await srv.init();
  const a = await srv.ok('orchestrator_authorize_task', authArgs(root));
  assert.equal(a.state, 'APPROVED_FOR_EXECUTION');
  const r = await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success please' });
  assert.ok(r.runId);
  const fin = await finished(srv);
  assert.equal(fin.workflowState, 'REVIEW_PENDING');
  const res = await srv.ok('codex_get_result', { taskId: 't1' });
  assert.match(res.sessionId, /^mock-/);
  assert.deepEqual(res.changedFiles, ['hello.txt']);
  assert.equal(res.lastMessage, 'mock finished');
  assert.equal(res.failureClass, null);
  assert.equal((await srv.ok('codex_get_session', { taskId: 't1' })).sessionId, res.sessionId);
  assert.ok(fs.existsSync(path.join(stateDirFor(root), 'runs', 't1.jsonl')));
  const argv = JSON.parse(fs.readFileSync(argvLog, 'utf8').trim().split('\n')[0]);
  assert.ok(argv.includes('workspace-write') && !argv.some((x) => /dangerously/.test(x)));
  assert.equal((await srv.ok('orchestrator_record_review', { taskId: 't1', verdict: 'APPROVED', notes: 'ok' })).workflowState, 'VERIFIED');
  await srv.close();
});

test('3 execute is rejected without lease / expired / paused / wrong workspace / escape / concurrent', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /no authorized task/);
  // bad workspaces at authorize time
  const other = fs.mkdtempSync(path.join(os.tmpdir(), 'orch-other-'));
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { workspace: other }))).text, /repo root or a registered git worktree/);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { workspace: `${root}/../${path.basename(other)}` }))).text, /"\.\."/);
  const link = path.join(root, 'link'); fs.symlinkSync(other, link);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { workspace: link }))).text, /repo root or a registered/);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { leaseMinutes: 61 }))).text, /leaseMinutes/);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { taskId: '../evil' }))).text, /taskId/);
  // a registered worktree IS allowed (positive control)
  const wt = path.join(path.dirname(root), `wt-${path.basename(root)}`);
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'feat', wt], { cwd: root });
  assert.equal((await srv.ok('orchestrator_authorize_task', authArgs(root, { workspace: fs.realpathSync(wt), branch: 'feat' }))).state, 'APPROVED_FOR_EXECUTION');
  // tamper: workspace swapped to a foreign dir after authorization is caught at execute time
  const s = readState(root); s.activeTask.workspace = other; writeStateRaw(root, s);
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /repo root or a registered/);
  // expired lease
  await srv.ok('orchestrator_authorize_task', authArgs(root, { leaseMinutes: 0.0005 }));
  await sleep(150);
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /lease expired/);
  // paused
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('orchestrator_pause', { reason: 'test' });
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /paused/);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root))).text, /paused/);
  await srv.ok('orchestrator_resume', {});
  // concurrent second run
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' })).text, /already active/);
  const [c1, c2] = await Promise.all([srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' }), srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' })]);
  assert.ok(c1.isError && c2.isError);
  await srv.ok('codex_cancel_task', { taskId: 't1' });
  await srv.close();
});

test('3b two simultaneous first executes: exactly one starts', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  const rs = await Promise.all([srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' }), srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' })]);
  assert.equal(rs.filter((r) => !r.isError).length, 1);
  await srv.ok('codex_cancel_task', { taskId: 't1' });
  await srv.close();
});

test('4 cancel: SIGTERM then SIGKILL for a process ignoring SIGTERM', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:ignoreterm' });
  const st = await waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.lastRun?.pid ? s : null; });
  const pid = st.lastRun.pid; assert.ok(pidAlive(pid));
  await waitFor(() => fs.existsSync(path.join(root, 'partial.txt')));
  const t0 = Date.now();
  const c = await srv.ok('codex_cancel_task', { taskId: 't1' });
  assert.equal(c.state, 'BLOCKED');
  assert.ok(!pidAlive(pid));
  assert.ok(Date.now() - t0 >= 250, 'waited for grace period before SIGKILL');
  assert.deepEqual(c.changedFiles, ['partial.txt']);
  assert.match((await srv.call('codex_cancel_task', { taskId: 't1' })).text, /no running/);
  await srv.close();
});

test('5 resume uses saved session id and needs a fresh lease', { timeout: 90000 }, async () => {
  const root = tempRepo(); const argvLog = path.join(root, '..', `argv-${path.basename(root)}.log`);
  const srv = startServer(root, { MOCK_ARGV_LOG: argvLog }); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root, { leaseMinutes: 0.01 }));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' });
  await finished(srv);
  const sid = (await srv.ok('codex_get_session', { taskId: 't1' })).sessionId;
  await sleep(800); // lease (0.6s) expires
  assert.match((await srv.call('codex_resume_task', { taskId: 't1', prompt: 'MOCK:success more' })).text, /lease expired/);
  await srv.ok('orchestrator_record_review', { taskId: 't1', verdict: 'CHANGES_REQUIRED', notes: 'append a line' });
  await srv.ok('orchestrator_pause', { reason: 'refresh lease' });
  await srv.ok('orchestrator_resume', { leaseMinutes: 5 });
  await srv.ok('codex_resume_task', { taskId: 't1', prompt: 'MOCK:success more' });
  await finished(srv);
  const lines = fs.readFileSync(argvLog, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const resumeArgv = lines[1];
  assert.deepEqual(resumeArgv.slice(0, 2), ['exec', 'resume']);
  assert.ok(resumeArgv.includes('sandbox_mode="workspace-write"'), 'resume carries the sandbox setting');
  assert.ok(!resumeArgv.some((x) => /dangerously/.test(x)));
  assert.equal(resumeArgv[resumeArgv.length - 2], sid);
  assert.equal(fs.readFileSync(path.join(root, 'hello.txt'), 'utf8'), 'hi\nsecond\n');
  assert.equal((await srv.ok('codex_get_session', { taskId: 't1' })).sessionId, sid);
  await srv.close();
});

test('6 usage-limit failure -> CLAUDE_EXECUTING, session id and partial changes preserved, no further assignment', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:usage' });
  const fin = await finished(srv);
  assert.equal(fin.workflowState, 'CLAUDE_EXECUTING');
  assert.equal(fin.codexUnavailable, true);
  const res = await srv.ok('codex_get_result', { taskId: 't1' });
  assert.equal(res.failureClass, 'usage_limit');
  assert.match(res.sessionId, /^mock-/);
  assert.deepEqual(res.changedFiles, ['partial.txt']);
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root, { taskId: 't2' }))).text, /unavailable/);
  assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /unavailable/);
  await srv.ok('orchestrator_resume', {});
  assert.equal((await srv.ok('codex_get_status')).codexUnavailable, false);
  // auth failure classified too, and 'other' -> BLOCKED
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:auth' });
  assert.equal((await finished(srv)).workflowState, 'CLAUDE_EXECUTING');
  assert.equal((await srv.ok('codex_get_result', { taskId: 't1' })).failureClass, 'auth');
  await srv.ok('orchestrator_resume', {});
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:fail' });
  assert.equal((await finished(srv)).workflowState, 'BLOCKED');
  await srv.close();
});

test('6b takeover preserves session id and partial changes; timeout classified', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root, { ORCH_RUN_TIMEOUT_MS: '600' }); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  await finished(srv);
  const res = await srv.ok('codex_get_result', { taskId: 't1' });
  assert.equal(res.failureClass, 'timeout'); assert.equal(res.workflowState, 'BLOCKED');
  const t = await srv.ok('orchestrator_takeover', {});
  assert.equal(t.state, 'CLAUDE_EXECUTING'); assert.match(t.sessionId, /^mock-/); assert.deepEqual(t.changedFiles, ['partial.txt']);
  await srv.close();
});

test('7 stdin close during a run -> child killed, PAUSED_WAITING_FOR_CLAUDE, refused until resume', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  const pid = (await waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.lastRun?.pid ? s : null; })).lastRun.pid;
  assert.ok(pidAlive(pid));
  await waitFor(() => fs.existsSync(path.join(root, 'partial.txt')));
  await srv.close();
  assert.ok(!pidAlive(pid), 'child killed');
  const s = readState(root);
  assert.equal(s.workflowState, 'PAUSED_WAITING_FOR_CLAUDE');
  assert.match(s.activeTask.codexSessionId, /^mock-/);
  assert.deepEqual(s.activeTask.changedFiles, ['partial.txt']);
  const srv2 = startServer(root); await srv2.init();
  assert.match((await srv2.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /paused/);
  await srv2.ok('orchestrator_resume', { leaseMinutes: 5 });
  await srv2.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' });
  assert.equal((await finished(srv2)).workflowState, 'REVIEW_PENDING');
  await srv2.close();
});

test('8 lease expiry during a run -> terminated and paused', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root, { leaseMinutes: 0.02 }));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  const pid = (await waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.lastRun?.pid ? s : null; })).lastRun.pid;
  const s = await waitFor(async () => { const x = await srv.ok('codex_get_status'); return x.workflowState === 'PAUSED_WAITING_FOR_CLAUDE' ? x : null; });
  assert.ok(!pidAlive(pid));
  assert.equal(s.runningInThisServer, false);
  assert.ok(readState(root).activeTask.blockers.some((b) => /lease expired/.test(b)));
  await srv.close();
});

test('9 restart recovery: stale CODEX_EXECUTING -> PAUSED_WAITING_FOR_CLAUDE', { timeout: 90000 }, async () => {
  const root = tempRepo();
  fs.mkdirSync(stateDirFor(root), { recursive: true });
  writeStateRaw(root, { workflowState: 'CODEX_EXECUTING', activeTask: { id: 't1', workspace: root, blockers: [], lastRun: { status: 'running', pid: 1 }, codexSessionId: 'mock-x' }, queue: [], sleep: { active: false }, events: [] });
  const srv = startServer(root); await srv.init();
  const s = await srv.ok('orchestrator_get_state');
  assert.equal(s.workflowState, 'PAUSED_WAITING_FOR_CLAUDE');
  assert.equal(s.activeTask.codexSessionId, 'mock-x');
  assert.equal(s.activeTask.lastRun.status, 'interrupted');
  await srv.close();
});

test('record_review: retry bound blocks after maxRetries CHANGES_REQUIRED', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('queue_add', { id: 'q1', phase: 'P', objective: 'do thing', acceptanceCriteria: ['x'], ownerApproved: true });
  await srv.ok('sleep_start', { budgetMinutes: 5, maxRetries: 1 });
  await srv.ok('orchestrator_authorize_task', authArgs(root, { taskId: 'q1' }));
  await srv.ok('codex_execute_task', { taskId: 'q1', prompt: 'MOCK:success' }); await finished(srv);
  assert.equal((await srv.ok('orchestrator_record_review', { taskId: 'q1', verdict: 'CHANGES_REQUIRED' })).workflowState, 'CHANGES_REQUIRED');
  const r = await srv.ok('orchestrator_record_review', { taskId: 'q1', verdict: 'CHANGES_REQUIRED' });
  assert.equal(r.workflowState, 'BLOCKED'); assert.equal(r.queueStatus, 'BLOCKED');
  await srv.ok('sleep_stop'); await srv.close();
});
