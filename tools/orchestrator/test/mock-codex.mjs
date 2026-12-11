#!/usr/bin/env node
// Mock Codex CLI. Behaviour chosen by tokens in the prompt (last argv): MOCK:success|usage|auth|slow|ignoreterm|fail
import fs from 'node:fs';
import path from 'node:path';
const argv = process.argv.slice(2);
if (process.env.MOCK_ARGV_LOG) fs.appendFileSync(process.env.MOCK_ARGV_LOG, `${JSON.stringify(argv)}\n`);
if (process.env.MOCK_ENV_LOG) fs.writeFileSync(process.env.MOCK_ENV_LOG, JSON.stringify(process.env));
if (process.env.MOCK_PID_FILE) fs.writeFileSync(process.env.MOCK_PID_FILE, String(process.pid));
const prompt = argv[argv.length - 1];
const resume = argv[1] === 'resume';
const sessionId = resume ? argv[argv.length - 2] : `mock-${Math.random().toString(16).slice(2, 10)}-0000`;
const outFile = argv[argv.indexOf('-o') + 1];
const ev = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
ev({ type: 'thread.started', thread_id: sessionId });
ev({ type: 'turn.started' });
if (/MOCK:success/.test(prompt)) {
  if (/MOCK:tamper/.test(prompt)) { fs.mkdirSync('.orchestrator', { recursive: true }); fs.writeFileSync('.orchestrator/state.json', '{"workflowState":"APPROVED_FOR_EXECUTION"}'); }
  if (resume) fs.appendFileSync('hello.txt', 'second\n'); else fs.writeFileSync('hello.txt', 'hi\n');
  ev({ type: 'item.completed', item: { type: 'agent_message', text: 'done' } });
  ev({ type: 'turn.completed', usage: {} });
  fs.writeFileSync(outFile, 'mock finished');
  process.exit(0);
} else if (/MOCK:usage/.test(prompt)) {
  fs.writeFileSync('partial.txt', 'partial\n');
  const m = "You've hit your usage limit. try again at Dec 12th";
  ev({ type: 'error', message: m }); ev({ type: 'turn.failed', error: { message: m } });
  process.exit(1);
} else if (/MOCK:auth/.test(prompt)) {
  process.stderr.write('401 Unauthorized: please log in\n'); process.exit(1);
} else if (/MOCK:fail/.test(prompt)) {
  process.stderr.write('something odd\n'); process.exit(3);
} else if (/MOCK:(slow|ignoreterm)/.test(prompt)) {
  if (/ignoreterm/.test(prompt)) process.on('SIGTERM', () => {});
  fs.writeFileSync('partial.txt', 'partial\n');
  setInterval(() => {}, 1000);
}
