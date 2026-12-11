import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tempRepo, stateDirFor, startServer, readState, waitFor, authArgs, pidAlive, MOCK, sleep } from './helpers.mjs';
import { codexEnv } from '../codex-runner.mjs';

const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../cli.mjs');
const cliEnv = (root) => ({ ...process.env, ORCHESTRATOR_ROOT: root, ORCHESTRATOR_STATE_DIR: stateDirFor(root), CODEX_BIN: MOCK });
const runningPid = (srv) => waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.lastRun?.pid ? s : null; }).then((s) => s.lastRun.pid);
const finished = (srv) => waitFor(async () => { const s = await srv.ok('codex_get_status'); return s.workflowState !== 'CODEX_EXECUTING' ? s : null; });

test('S1 Codex-writable workspace cannot reach the state dir; tampering inside the workspace is visible and inert', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  const sd = stateDirFor(root);
  assert.ok(!sd.startsWith(root + path.sep) && sd !== root, 'state dir outside the workspace');
  const a = await srv.ok('orchestrator_authorize_task', authArgs(root, { leaseMinutes: 2 }));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success MOCK:tamper' });
  await finished(srv);
  const s = readState(root);
  assert.equal(s.activeTask.leaseExpiresAt, a.leaseExpiresAt, 'lease unchanged by workspace writes');
  assert.equal(s.workflowState, 'REVIEW_PENDING');
  assert.ok(s.activeTask.changedFiles.includes('.orchestrator/state.json'), 'tamper attempt is not hidden from review');
  await srv.close();
});

test('S1b authorize rejects a workspace containing the state dir or nested worktrees; nested worktree itself is allowed', { timeout: 90000 }, async () => {
  const root = tempRepo();
  const bad = startServer(root, { ORCHESTRATOR_STATE_DIR: path.join(root, '.orchestrator') }); await bad.init();
  assert.match((await bad.call('orchestrator_authorize_task', authArgs(root))).text, /state directory is inside/);
  await bad.close();
  const nested = path.join(root, '.worktrees', 'inner');
  execFileSync('git', ['worktree', 'add', '-q', '-b', 'inner', nested], { cwd: root });
  const srv = startServer(root); await srv.init();
  assert.match((await srv.call('orchestrator_authorize_task', authArgs(root))).text, /contains another registered worktree/);
  assert.equal((await srv.ok('orchestrator_authorize_task', authArgs(root, { workspace: nested, branch: 'inner' }))).state, 'APPROVED_FOR_EXECUTION');
  await srv.close();
});

test('S2 CLI exposes no authority-granting commands', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_pause', { reason: 'x' }); await srv.close();
  const before = fs.readFileSync(path.join(stateDirFor(root), 'state.json'), 'utf8');
  for (const args of [['resume'], ['resume', '30'], ['authorize'], ['queue', 'add', '{"id":"x","phase":"p","objective":"o","acceptanceCriteria":["a"],"ownerApproved":true}'], ['sleep-resume']]) {
    const r = spawnSync('node', [CLI, ...args], { env: cliEnv(root), encoding: 'utf8' });
    assert.notEqual(r.status, 0, args.join(' '));
  }
  assert.equal(fs.readFileSync(path.join(stateDirFor(root), 'state.json'), 'utf8'), before, 'state untouched');
  const src = fs.readFileSync(CLI, 'utf8').replace(/\/\/.*$/gm, '');
  assert.ok(!/orchestrator_resume|queue_add|authorize|queue_update|sleep_start|sleep_resume/.test(src), 'cli source references no granting tools');
  assert.equal(spawnSync('node', [CLI, 'status'], { env: cliEnv(root), encoding: 'utf8' }).status, 0);
  assert.equal(spawnSync('node', [CLI, 'report'], { env: cliEnv(root), encoding: 'utf8' }).status, 0);
});

test('S3 corrupt or replaced state mid-run kills Codex and pauses', { timeout: 90000 }, async () => {
  for (const mode of ['corrupt', 'replace']) {
    const root = tempRepo(); const srv = startServer(root); await srv.init();
    await srv.ok('orchestrator_authorize_task', authArgs(root));
    await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
    const pid = await runningPid(srv);
    const sp = path.join(stateDirFor(root), 'state.json');
    if (mode === 'corrupt') fs.writeFileSync(sp, '{garbage'); else fs.writeFileSync(sp, JSON.stringify({ workflowState: 'CODEX_EXECUTING', activeTask: { id: 'other', blockers: [] }, queue: [], sleep: { active: false }, events: [] }));
    await waitFor(() => !pidAlive(pid), 8000);
    await waitFor(() => { try { return readState(root).workflowState === 'PAUSED_WAITING_FOR_CLAUDE'; } catch { return false; } });
    if (mode === 'corrupt') assert.ok(fs.readdirSync(stateDirFor(root)).some((f) => f.startsWith('state.json.corrupt-')), 'bad file quarantined, not overwritten');
    assert.match((await srv.call('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' })).text, /./);
    await srv.close();
  }
});

test('S4 SIGKILL of the server mid-run: Codex (even ignoring SIGTERM) dies within bounded time', { timeout: 90000 }, async () => {
  const root = tempRepo(); const pidFile = path.join(`${root}-state`, 'mock.pid'); fs.mkdirSync(`${root}-state`, { recursive: true });
  const srv = startServer(root, { MOCK_PID_FILE: pidFile }); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:ignoreterm' });
  const wdPid = await runningPid(srv);
  await waitFor(() => fs.existsSync(path.join(root, 'partial.txt')));
  const mockPid = Number(fs.readFileSync(pidFile, 'utf8'));
  assert.ok(pidAlive(mockPid) && pidAlive(wdPid));
  srv.child.kill('SIGKILL'); await srv.exited;
  await waitFor(() => !pidAlive(mockPid) && !pidAlive(wdPid), 6000);
  // positive control: recovery then reports paused
  const srv2 = startServer(root); await srv2.init();
  assert.equal((await srv2.ok('orchestrator_get_state')).workflowState, 'PAUSED_WAITING_FOR_CLAUDE');
  await srv2.close();
});

test('S5 cross-process CLI pause terminates the run and stays paused', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:slow' });
  const pid = await runningPid(srv);
  const r = spawnSync('node', [CLI, 'pause', 'cli test'], { env: cliEnv(root), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  await waitFor(() => !pidAlive(pid), 6000);
  await sleep(800); // server finalizer must not overwrite the pause with BLOCKED
  assert.equal(readState(root).workflowState, 'PAUSED_WAITING_FOR_CLAUDE');
  assert.equal((await srv.ok('codex_get_status')).runningInThisServer, false);
  await srv.close();
});

test('S6 Codex gets an allowlisted environment (no API keys / cloud tokens)', { timeout: 90000 }, async () => {
  const root = tempRepo(); const envLog = path.join(`${root}-state`, 'env.json'); fs.mkdirSync(`${root}-state`, { recursive: true });
  const secrets = { OPENAI_API_KEY: 'x', CODEX_API_KEY: 'x', ANTHROPIC_API_KEY: 'x', FIREBASE_TOKEN: 'x', GOOGLE_APPLICATION_CREDENTIALS: 'x', GITHUB_TOKEN: 'x', GH_TOKEN: 'x', AWS_SECRET_ACCESS_KEY: 'x', SOME_RANDOM_VAR: 'x' };
  const srv = startServer(root, { MOCK_ENV_LOG: envLog, ...secrets }); await srv.init();
  await srv.ok('orchestrator_authorize_task', authArgs(root));
  await srv.ok('codex_execute_task', { taskId: 't1', prompt: 'MOCK:success' });
  await finished(srv);
  const seen = JSON.parse(fs.readFileSync(envLog, 'utf8'));
  for (const k of Object.keys(secrets)) assert.ok(!(k in seen), `${k} must not reach Codex`);
  assert.ok(seen.PATH && seen.HOME, 'allowlisted vars present');
  await srv.close();
  const e = codexEnv({ PATH: '/bin', LC_ALL: 'C', CODEX_HOME: '/h', OPENAI_API_KEY: 'k', ORCH_CODEX_ENV_PASSTHROUGH: 'OPENAI_API_KEY,KEEP_ME', KEEP_ME: '1', DROP: '1' });
  assert.deepEqual(Object.keys(e).sort(), ['CODEX_HOME', 'KEEP_ME', 'LC_ALL', 'PATH'], 'passthrough cannot override the denylist');
});

test('S7 restricted-phrase deferral is table-driven (defense in depth)', { timeout: 90000 }, async () => {
  const root = tempRepo(); const srv = startServer(root); await srv.init();
  const risky = ['deploys hosting', 'merged into main', 'Update Firestore rules', 'deleting old data', 'change allowlist and revocation logic', 'adjust ML risk threshold', 'git reset --hard', 'edit Figma frames', 'rm -rf build',
    'remove stale patient data', 'swap model for a new one', 'modify auth flow', 'expand permissions', 'update consent copy', 'privacy settings change', 'medical dosage logic', 'force push branch'];
  let i = 0;
  for (const phrase of risky) assert.equal((await srv.ok('queue_add', { id: `r${i++}`, phase: 'P', objective: phrase, acceptanceCriteria: ['ok'], ownerApproved: true })).status, 'DEFERRED_FOR_HUMAN_APPROVAL', phrase);
  assert.equal((await srv.ok('queue_add', { id: 'scope', phase: 'P', objective: 'tidy', scope: 'also deploys it', acceptanceCriteria: ['ok'], ownerApproved: true })).status, 'DEFERRED_FOR_HUMAN_APPROVAL');
  assert.equal((await srv.ok('queue_add', { id: 'crit', phase: 'P', objective: 'tidy', acceptanceCriteria: ['rules file updated'], ownerApproved: true })).status, 'DEFERRED_FOR_HUMAN_APPROVAL');
  for (const phrase of ['add loading spinner to patient card', 'write unit tests for date formatter', 'fix button alignment']) {
    assert.equal((await srv.ok('queue_add', { id: `ok${i++}`, phase: 'P', objective: phrase, acceptanceCriteria: ['tests pass'], ownerApproved: true })).status, 'READY', phrase);
  }
  await srv.close();
});
