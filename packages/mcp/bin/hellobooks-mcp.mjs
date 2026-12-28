#!/usr/bin/env node
/**
 * @hellobooks/mcp — stdio-to-HTTP MCP proxy for HelloBooks.
 *
 * Usage:
 *   npx @hellobooks/mcp                     # start stdio proxy (for Claude Desktop / MCP clients)
 *   npx @hellobooks/mcp --setup             # print setup instructions for every client
 *   npx @hellobooks/mcp --url               # print the HTTP endpoint URL
 *
 * As an MCP server in claude_desktop_config.json:
 *   { "mcpServers": { "hellobooks": { "command": "npx", "args": ["-y", "@hellobooks/mcp"] } } }
 *
 * Or skip the proxy entirely and connect over HTTP:
 *   claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp
 */

import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const MCP_ENDPOINT = process.env.HELLOBOOKS_MCP_URL || 'https://agents.hellobooks.ai/mcp';
const { version: VERSION } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  process.stderr.write(`
@hellobooks/mcp v${VERSION}

Usage:
  npx @hellobooks/mcp            Start stdio MCP proxy to agents.hellobooks.ai
  npx @hellobooks/mcp --setup    Print setup instructions for all MCP clients
  npx @hellobooks/mcp --url      Print the HTTP endpoint URL
  npx @hellobooks/mcp --version  Print version

Connects AI agents to HelloBooks' public, read-only MCP server: product
pricing, integrations, compliance, features, and more.

No authentication required. Free to use.
`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write(`${VERSION}\n`);
  process.exit(0);
}

if (args.includes('--url')) {
  process.stdout.write(`${MCP_ENDPOINT}\n`);
  process.exit(0);
}

if (args.includes('--setup')) {
  process.stdout.write(`
HelloBooks MCP — free, read-only, no auth required

┌─ Claude Code (recommended — direct HTTP, no proxy needed)
│  claude mcp add --transport http hellobooks ${MCP_ENDPOINT}

┌─ Claude Desktop (stdio proxy via npx)
│  Add to claude_desktop_config.json:
│  {
│    "mcpServers": {
│      "hellobooks": {
│        "command": "npx",
│        "args": ["-y", "@hellobooks/mcp"]
│      }
│    }
│  }

┌─ Cursor / Windsurf / Cline
│  Add to your MCP config:
│  {
│    "mcpServers": {
│      "hellobooks": {
│        "url": "${MCP_ENDPOINT}",
│        "transport": "streamable-http"
│      }
│    }
│  }

┌─ VS Code (Copilot agent mode)
│  Add to .vscode/mcp.json:
│  {
│    "servers": {
│      "hellobooks": {
│        "type": "http",
│        "url": "${MCP_ENDPOINT}"
│      }
│    }
│  }

┌─ Any MCP client (HTTP)
│  Endpoint: ${MCP_ENDPOINT}
│  Transport: streamable-http
│  Auth: none

Docs: https://agents.hellobooks.ai
Source: https://github.com/Meru-Fin-Tech/HelloBooks-MCP-Public
`);
  process.exit(0);
}

// --- stdio-to-HTTP proxy mode ---

let sessionId = null;
let protocolVersion = null;
/** The client's handshake, kept so an expired session can be reopened. */
let initializeMessage = null;
/** Everything after `initialize` waits for it: the server rejects calls without a session. */
let ready = Promise.resolve();

process.stderr.write(`@hellobooks/mcp v${VERSION} — proxying stdio to ${MCP_ENDPOINT}\n`);

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    process.stderr.write(`Invalid JSON: ${line.slice(0, 100)}\n`);
    return;
  }

  if (message.method === 'initialize') {
    initializeMessage = message;
    sessionId = null;
    protocolVersion = null;
    ready = forward(message);
  } else {
    ready.then(() => forward(message));
  }
});

// stdin closing means no more requests, not that the answers in flight are unwanted:
// Node keeps running until those finish, then exits by itself.

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

/** Send one client message and relay the reply. Never rejects. */
async function forward(message) {
  try {
    let res = await post(message);
    // The server forgets sessions when it restarts. Reopen once and retry.
    if (message.method !== 'initialize' && initializeMessage && (await isSessionError(res))) {
      await reopenSession();
      res = await post(message);
    }
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${MCP_ENDPOINT}`);
    if (message.method === 'initialize') sessionId = res.headers.get('mcp-session-id');
    await relay(res, message.method === 'initialize' ? rememberProtocol : send);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    // Notifications have no id and must not be answered.
    if (message.id !== undefined && message.method) {
      send({ jsonrpc: '2.0', id: message.id, error: { code: -32603, message: `Proxy error: ${err.message}` } });
    }
  }
}

function rememberProtocol(reply) {
  protocolVersion = reply.result?.protocolVersion ?? protocolVersion;
  send(reply);
}

function post(message) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'User-Agent': `hellobooks-mcp/${VERSION}`,
  };
  if (sessionId) headers['Mcp-Session-Id'] = sessionId;
  if (protocolVersion) headers['MCP-Protocol-Version'] = protocolVersion;
  return fetch(MCP_ENDPOINT, { method: 'POST', headers, body: JSON.stringify(message) });
}

async function isSessionError(res) {
  if (res.status !== 400 && res.status !== 404) return false;
  return /session/i.test(await res.clone().text());
}

let reopening = null;
/** Replay the handshake silently; calls that fail together share one attempt. */
function reopenSession() {
  reopening ??= (async () => {
    sessionId = null;
    const res = await post(initializeMessage);
    if (!res.ok) throw new Error(`could not reopen the session (HTTP ${res.status})`);
    sessionId = res.headers.get('mcp-session-id');
    await res.text();
    await (await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).text();
  })().finally(() => { reopening = null; });
  return reopening;
}

/** Hand every JSON-RPC message in a JSON or SSE reply to `emit`. */
async function relay(res, emit) {
  if (!(res.headers.get('content-type') ?? '').includes('text/event-stream')) {
    const text = await res.text();
    if (text.trim()) emit(JSON.parse(text));
    return;
  }
  const decoder = new TextDecoder(); // keeps multi-byte characters split across chunks intact
  let buffer = '';
  const flush = (block) => {
    const data = block
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trimStart())
      .join('\n');
    if (data.trim()) emit(JSON.parse(data));
  };
  for await (const chunk of res.body) {
    buffer = (buffer + decoder.decode(chunk, { stream: true })).replaceAll('\r\n', '\n');
    let end;
    while ((end = buffer.indexOf('\n\n')) !== -1) {
      flush(buffer.slice(0, end));
      buffer = buffer.slice(end + 2);
    }
  }
  flush(buffer + decoder.decode());
}
