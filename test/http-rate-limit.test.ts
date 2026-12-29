/**
 * Runs the real HTTP server: the limiters are configured at module load, and
 * express-rate-limit only logs a bad configuration instead of throwing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';

async function freePort(): Promise<number> {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  await once(probe, 'close');
  return port;
}

test('session limiter: one IPv6 subnet shares a budget and start-up logs no limiter error', { timeout: 60_000 }, async () => {
  const port = await freePort();
  const server = spawn(process.execPath, ['--import', 'tsx', 'src/http.ts'], {
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  try {
    await new Promise<void>((resolve, reject) => {
      const onData = (chunk: Buffer) => {
        output += chunk;
        if (output.includes('listening on')) resolve();
      };
      server.stdout.on('data', onData);
      server.stderr.on('data', onData);
      server.once('error', reject);
      server.once('exit', (code) => reject(new Error(`server exited early (${code}): ${output}`)));
    });

    // The server trusts one proxy hop, so X-Forwarded-For sets the client IP.
    const remaining = async (ip: string) => {
      const res = await fetch(`http://127.0.0.1:${port}/mcp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: '{}',
      });
      await res.arrayBuffer();
      return res.headers.get('ratelimit')?.match(/remaining=(\d+)/)?.[1];
    };
    assert.equal(await remaining('2001:db8:1:1::1'), '299');
    assert.equal(await remaining('2001:db8:1:1::2'), '298', 'same subnet shares the budget');
    assert.equal(await remaining('2001:db8:ffff:1::1'), '299', 'another subnet has its own');
    assert.equal(await remaining('203.0.113.1'), '299');
    assert.equal(await remaining('203.0.113.2'), '299', 'IPv4 addresses stay separate');
    assert.doesNotMatch(output, /ERR_ERL_/);
  } finally {
    server.kill();
  }
});
