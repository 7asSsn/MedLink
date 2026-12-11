#!/usr/bin/env node
// Minimal MCP stdio server (JSON-RPC 2.0, newline-delimited). Reachable only from the Claude session that spawned it.
// Stdlib only. Exposes no merge/deploy/push/commit tools by design.
import readline from 'node:readline';
import { createCore } from './core.mjs';

const SUPPORTED = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const core = createCore();
const send = (o) => process.stdout.write(`${JSON.stringify(o)}\n`);
const ok = (id, result) => send({ jsonrpc: '2.0', id, result });
const err = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

async function handle(msg) {
  const { id, method, params } = msg;
  const isReq = id !== undefined && id !== null;
  if (!method) return;
  try {
    switch (method) {
      case 'initialize': {
        const want = params?.protocolVersion;
        return ok(id, { protocolVersion: SUPPORTED.includes(want) ? want : SUPPORTED[0], capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'medlink-orchestrator', version: '0.1.0' },
          instructions: 'Claude-only orchestration bridge to Codex. Authorize tasks explicitly; Codex never commits, pushes, merges or deploys.' });
      }
      case 'notifications/initialized': case 'notifications/cancelled': return;
      case 'ping': return isReq && ok(id, {});
      case 'tools/list':
        return ok(id, { tools: Object.values(core.tools).map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
      case 'tools/call': {
        const tool = core.tools[params?.name];
        if (!tool) return err(id, -32602, `Unknown tool: ${params?.name}`);
        try {
          const result = await tool.handler(params.arguments || {});
          return ok(id, { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], isError: false });
        } catch (e) {
          return ok(id, { content: [{ type: 'text', text: `Error: ${e.message}` }], isError: true });
        }
      }
      default:
        return isReq ? err(id, -32601, `Method not found: ${method}`) : undefined;
    }
  } catch (e) { if (isReq) err(id, -32603, e.message); }
}

await core.recover();
core.startSupervision();
const rl = readline.createInterface({ input: process.stdin });
const pending = new Set();
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return err(null, -32700, 'Parse error'); }
  if (Array.isArray(msg)) return err(null, -32600, 'Batches are not supported');
  const p = handle(msg).finally(() => pending.delete(p));
  pending.add(p);
});
rl.on('close', async () => {
  // Claude session gone: fail closed.
  await Promise.allSettled([...pending]);
  try { await core.onClientGone(); } catch (e) { process.stderr.write(`client-gone handler error: ${e.message}\n`); }
  await core.shutdown();
  process.exit(0);
});
// Last-resort cleanup: never leave a Codex process group behind.
process.on('exit', () => core.killRunSync());
for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, (e) => { process.stderr.write(`fatal: ${e?.stack || e}\n`); core.killRunSync(); process.exit(1); });
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, async () => { try { await core.onClientGone(); await core.shutdown(); } finally { process.exit(0); } });
