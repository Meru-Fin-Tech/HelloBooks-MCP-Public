/**
 * Tool ↔ discovery-catalog sync guard.
 *
 * The set of tools actually registered on the MCP server (what /mcp serves) and
 * TOOL_CATALOG (what the discovery surface — catalog.json, llms.txt, the A2A
 * card, the sitemap — advertises) must be identical. If they drift, an agent
 * that reads the discovery files sees a tool that isn't there, or misses one
 * that is. This test connects a real client, lists the live tools, and asserts
 * the two sets match exactly — so adding a tool without cataloguing it (or the
 * reverse) fails CI instead of shipping a lie in the discovery surface.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

import { createServer } from '../src/server.js';
import { TOOL_CATALOG, DEPRECATED_TOOL_ALIASES } from '../src/discovery.js';
import { CHANGELOG } from '../src/data/about.js';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';

// Deprecated aliases are registered but intentionally kept out of the discovery
// catalog; the canonical list lives in src/discovery.ts.
const DEPRECATED_ALIASES = DEPRECATED_TOOL_ALIASES;

test('every registered MCP tool is in TOOL_CATALOG and vice versa', async () => {
  const server = createServer();
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'catalog-sync-probe', version: '1.0.0' }, { capabilities: {} });
  await Promise.all([server.connect(st), client.connect(ct)]);
  try {
    const { tools } = await client.listTools();
    const registered = new Set(tools.map((t) => t.name));
    const cataloged = new Set(TOOL_CATALOG.map((t) => t.name));

    // A registered tool must be catalogued UNLESS it is a known deprecated alias.
    const registeredNotCataloged = [...registered]
      .filter((n) => !cataloged.has(n) && !DEPRECATED_ALIASES.has(n))
      .sort();
    const catalogedNotRegistered = [...cataloged].filter((n) => !registered.has(n)).sort();

    assert.deepEqual(
      registeredNotCataloged,
      [],
      `tools registered on the server but missing from TOOL_CATALOG (add them to src/discovery.ts): ${registeredNotCataloged.join(', ')}`,
    );
    assert.deepEqual(
      catalogedNotRegistered,
      [],
      `tools in TOOL_CATALOG but not registered on the server (stale catalog entry): ${catalogedNotRegistered.join(', ')}`,
    );

    // Every declared alias must actually be registered (catch a stale allowlist)
    // and must stay out of the public catalog.
    for (const alias of DEPRECATED_ALIASES) {
      assert.ok(registered.has(alias), `deprecated alias ${alias} is not registered`);
      assert.ok(!cataloged.has(alias), `deprecated alias ${alias} must not be in TOOL_CATALOG`);
    }

    // Public (non-alias) registered tools must match the catalog exactly.
    const registeredPublic = [...registered].filter((n) => !DEPRECATED_ALIASES.has(n));
    assert.equal(registeredPublic.length, cataloged.size, 'public tool counts must match exactly');
  } finally {
    await client.close();
    await server.close();
  }
});

test('how_munimji_helps alias returns the primary answer plus a deprecation notice', async () => {
  const server = createServer();
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'alias-probe', version: '1.0.0' }, { capabilities: {} });
  await Promise.all([server.connect(st), client.connect(ct)]);
  try {
    const args = { businessDescription: 'I run a retail shop', area: 'banking-cash', autonomy: 'approval' };
    const call = async (name: string) =>
      (await client.callTool({ name, arguments: args })).structuredContent as Record<string, unknown>;
    const primary = await call('how_ai_assistant_helps');
    const { deprecated, deprecationNote, ...answer } = await call('how_munimji_helps');
    assert.deepEqual(answer, primary, 'alias answer must match the primary tool');
    // docs/DEPRECATION_POLICY.md: flag + note in the response, plus a changelog entry.
    assert.equal(deprecated, true);
    assert.match(String(deprecationNote), /how_ai_assistant_helps/);
    assert.equal(primary.deprecated, undefined, 'the current tool must not be flagged');
    assert.ok(
      CHANGELOG.some((e) => JSON.stringify(e).includes('how_munimji_helps')),
      'the deprecation needs a changelog entry',
    );
  } finally {
    await client.close();
    await server.close();
  }
});

test('TOOL_CATALOG has no duplicate tool names', () => {
  const names = TOOL_CATALOG.map((t) => t.name);
  assert.equal(new Set(names).size, names.length, 'duplicate tool name in TOOL_CATALOG');
});
