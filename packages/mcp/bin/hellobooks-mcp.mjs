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
 *   { "mcpServers": { "hellobooks": { "command": "npx", "args": ["@hellobooks/mcp"] } } }
 *
 * Or skip the proxy entirely and connect over HTTP:
 *   claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp
 */

import { createInterface } from 'node:readline';
import https from 'node:https';

const MCP_ENDPOINT = 'https://agents.hellobooks.ai/mcp';
const VERSION = '1.0.0';

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  process.stderr.write(`
@hellobooks/mcp v${VERSION} — Talk to your books.

Usage:
  npx @hellobooks/mcp            Start stdio MCP proxy to agents.hellobooks.ai
  npx @hellobooks/mcp --setup    Print setup instructions for all MCP clients
  npx @hellobooks/mcp --url      Print the HTTP endpoint URL
  npx @hellobooks/mcp --version  Print version

Connects AI agents to HelloBooks' public MCP server — ${countStr()} tools
covering pricing, integrations, compliance, features, and more.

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
╔══════════════════════════════════════════════════════════════╗
║  HelloBooks MCP — Talk to your books                        ║
║  ${countStr()} tools · Free · No auth required                    ║
╚══════════════════════════════════════════════════════════════╝

┌─ Claude Code (recommended — direct HTTP, no proxy needed)
│  claude mcp add --transport http hellobooks ${MCP_ENDPOINT}

┌─ Claude Desktop (stdio proxy via npx)
│  Add to claude_desktop_config.json:
│  {
│    "mcpServers": {
│      "hellobooks": {
│        "command": "npx",
│        "args": ["@hellobooks/mcp"]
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

process.stderr.write(`@hellobooks/mcp v${VERSION} — proxying stdio to ${MCP_ENDPOINT}\n`);

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let buffer = '';

process.stdin.on('data', (chunk) => {
  buffer += chunk.toString();
  let newlineIdx;
  while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, newlineIdx).trim();
    buffer = buffer.slice(newlineIdx + 1);
    if (line) handleMessage(line);
  }
});

process.stdin.on('end', () => {
  process.exit(0);
});

function handleMessage(line) {
  let parsed;
  try {
    parsed = JSON.parse(line);
  } catch {
    process.stderr.write(`Invalid JSON: ${line.slice(0, 100)}\n`);
    return;
  }

  forwardToServer(parsed);
}

function forwardToServer(message) {
  const body = JSON.stringify(message);
  const url = new URL(MCP_ENDPOINT);

  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json, text/event-stream',
    'User-Agent': `@hellobooks/mcp/${VERSION}`,
  };
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId;
  }

  const req = https.request(
    {
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname,
      method: 'POST',
      headers,
    },
    (res) => {
      const newSessionId = res.headers['mcp-session-id'];
      if (newSessionId) sessionId = newSessionId;

      const contentType = res.headers['content-type'] || '';

      if (contentType.includes('text/event-stream')) {
        let sseBuffer = '';
        res.on('data', (chunk) => {
          sseBuffer += chunk.toString();
          let idx;
          while ((idx = sseBuffer.indexOf('\n\n')) !== -1) {
            const block = sseBuffer.slice(0, idx);
            sseBuffer = sseBuffer.slice(idx + 2);
            for (const line of block.split('\n')) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data.trim()) {
                  process.stdout.write(data + '\n');
                }
              }
            }
          }
        });
        res.on('end', () => {
          if (sseBuffer.trim()) {
            for (const line of sseBuffer.split('\n')) {
              if (line.startsWith('data: ')) {
                const data = line.slice(6);
                if (data.trim()) process.stdout.write(data + '\n');
              }
            }
          }
        });
      } else {
        let responseBody = '';
        res.on('data', (chunk) => { responseBody += chunk.toString(); });
        res.on('end', () => {
          if (responseBody.trim()) {
            process.stdout.write(responseBody.trim() + '\n');
          }
        });
      }
    },
  );

  req.on('error', (err) => {
    const errorResponse = JSON.stringify({
      jsonrpc: '2.0',
      id: message.id ?? null,
      error: { code: -32603, message: `Proxy error: ${err.message}` },
    });
    process.stdout.write(errorResponse + '\n');
  });

  req.write(body);
  req.end();
}

function countStr() { return '50+'; }
