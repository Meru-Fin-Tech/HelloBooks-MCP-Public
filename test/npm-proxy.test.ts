/**
 * packages/mcp — the stdio-to-HTTP bridge, run as a real child process against
 * a stub server that, like ours, rejects any call without a valid session.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const BIN = 'packages/mcp/bin/hellobooks-mcp.mjs';
const INIT = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } };
const READY = { jsonrpc: '2.0', method: 'notifications/initialized' };
const LIST = { jsonrpc: '2.0', id: 2, method: 'tools/list' };

type Reply = { id: unknown; result?: { text?: string }; error?: { message: string } };

/** Send every message at once, close stdin, and collect what the bridge prints. */
async function run(messages: object[], opts: { expireOnce?: boolean; fail?: boolean } = {}): Promise<Reply[]> {
  let session = 0;
  let expire = opts.expireOnce ?? false;
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => setTimeout(() => {
      const msg = JSON.parse(body);
      const reject = (status: number, message: string): void => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message } }));
      };
      if (opts.fail) return reject(503, 'down');
      if (msg.method === 'initialize') session += 1;
      else if (req.headers['mcp-session-id'] !== `s${session}`) return reject(400, 'no valid session id');
      if (msg.method === 'tools/list' && expire) {
        expire = false;
        session += 1;
        return reject(400, 'no valid session id');
      }
      if (msg.id === undefined) {
        res.writeHead(202).end();
        return;
      }
      res.writeHead(200, { 'content-type': 'text/event-stream', 'mcp-session-id': `s${session}` });
      const bytes = Buffer.from(`event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { text: '₹419' } })}\n\n`);
      const mid = bytes.indexOf(0xe2) + 1; // split inside the rupee sign
      res.write(bytes.subarray(0, mid));
      setTimeout(() => res.end(bytes.subarray(mid)), 20);
    }, 30));
  });
  await new Promise<void>((r) => { server.listen(0, '127.0.0.1', r); });
  try {
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/mcp`;
    const child = spawn(process.execPath, [BIN], { env: { ...process.env, HELLOBOOKS_MCP_URL: url } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stdin.end(messages.map((m) => `${JSON.stringify(m)}\n`).join(''));
    await new Promise((r) => { child.on('close', r); });
    return out.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('messages sent back to back all get answered, even after stdin closes', async () => {
  const replies = await run([INIT, READY, LIST]);
  assert.deepEqual(replies.map((r) => r.id), [1, 2]);
  assert.ok(replies.every((r) => r.result?.text === '₹419'));
});

test('an expired session is reopened without the client noticing', async () => {
  const replies = await run([INIT, READY, LIST], { expireOnce: true });
  assert.deepEqual(replies.map((r) => [r.id, Boolean(r.error)]), [[1, false], [2, false]]);
});

test('a server failure answers the request by id and stays silent for notifications', async () => {
  const replies = await run([INIT, READY, LIST], { fail: true });
  assert.deepEqual(replies.map((r) => r.id), [1, 2]);
  assert.ok(replies.every((r) => /503/.test(r.error?.message ?? '')));
});
