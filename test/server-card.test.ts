/**
 * The server card is read before a client connects, so it must not contradict
 * what /mcp reports. These tests compare it with a real MCP handshake.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/sdk/types.js';
import { createServer } from '../src/server.js';
import {
  DEPRECATED_TOOL_ALIASES, generateLlmsFullTxt, generateLlmsTxt, generateMcpServerCard,
} from '../src/discovery.js';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';

interface Card {
  $schema: string;
  name: string;
  title: string;
  version: string;
  description: string;
  websiteUrl: string;
  repository: { url: string; source: string };
  remotes: { type: string; url: string; supportedProtocolVersions: string[] }[];
  serverInfo: { name: string; version: string };
  endpoint: string;
  transport: { type: string; endpoint: string };
  protocolVersion: string;
  capabilities: Record<string, unknown>;
  tools: { name: string }[];
  authentication: { required: boolean; schemes: string[] };
}
const card = generateMcpServerCard() as unknown as Card;

test('server card meets the current Server Card schema constraints', () => {
  assert.equal(card.$schema, 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json');
  assert.match(card.name, /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
  assert.ok(card.description.length >= 1 && card.description.length <= 100, `description is ${card.description.length} characters`);
  assert.ok(card.title.length <= 100);
  assert.equal(card.remotes.length, 1);
  assert.equal(card.remotes[0].type, 'streamable-http');
  assert.match(card.remotes[0].url, /^https:\/\/\S+\/mcp$/);
  assert.deepEqual(card.remotes[0].supportedProtocolVersions, [...SUPPORTED_PROTOCOL_VERSIONS]);
  assert.equal(card.repository.source, 'github');
});

test('server card identity matches the registry entry in server.json', () => {
  const registry = JSON.parse(readFileSync(new URL('../server.json', import.meta.url), 'utf8')) as Card;
  // GitHub namespaces are case-insensitive, and server.json's casing is being corrected separately.
  assert.equal(card.name.toLowerCase(), registry.name.toLowerCase());
  assert.equal(card.version, registry.version);
  assert.equal(card.websiteUrl, registry.websiteUrl);
  assert.deepEqual(card.repository, registry.repository);
  assert.equal(card.remotes[0].url, registry.remotes[0].url);
});

test('server card matches what a client sees after connecting to /mcp', async () => {
  const server = createServer();
  const client = new Client({ name: 'card-probe', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  try {
    const info = client.getServerVersion();
    assert.equal(card.serverInfo.name, info?.name);
    assert.equal(card.serverInfo.version, info?.version);
    assert.equal(card.version, info?.version);
    assert.deepEqual(card.capabilities, client.getServerCapabilities());
    assert.equal(card.protocolVersion, LATEST_PROTOCOL_VERSION);
    const { tools } = await client.listTools();
    // Deprecated aliases still answer, but the card must not advertise them.
    const current = tools.map((t) => t.name).filter((name) => !DEPRECATED_TOOL_ALIASES.has(name));
    assert.deepEqual(card.tools.map((t) => t.name).sort(), current.sort());
  } finally {
    await client.close();
    await server.close();
  }
});

test('server card keeps the SEP-1649 fields consistent with the current ones', () => {
  assert.equal(card.endpoint, card.remotes[0].url);
  assert.deepEqual(card.transport, { type: 'streamable-http', endpoint: card.endpoint });
  assert.deepEqual(card.authentication, { required: false, schemes: [] });
});

test('both llms.txt variants link the server card', () => {
  for (const text of [generateLlmsTxt(), generateLlmsFullTxt()]) {
    assert.ok(text.includes('/.well-known/mcp/server-card.json'));
  }
});
