import { test } from 'node:test';
import assert from 'node:assert/strict';

import reference from '../src/data/developerApi.json' with { type: 'json' };
import {
  API_CATEGORIES, API_OPERATION_COUNT, API_RESOURCES, MCP_TOOL_DOMAINS, MCP_TOOL_TOTAL, OAUTH_SCOPES,
} from '../src/data/authenticatedSurface.js';
import { authenticatedSurface } from '../src/tools/authenticatedSurface.js';

type Result = {
  surface: string;
  mcp?: { matchedDomains: number; totalTools: number; availableDomains?: string[]; domains: Array<{ key: string; toolCount: number; tools?: string[] }> };
  api?: { matchedResources: number; resources?: Array<{ name: string; category: string }>; scopes: Array<{ scope: string }> };
};
const run = (args = {}) => authenticatedSurface(args) as unknown as Result;
const resource = (name: string) => API_RESOURCES.find((r) => r.name === name)!;
const names = (r: Result) => r.api!.resources!.map((x) => x.name);

test('authenticated surface: API side covers every operation in the generated reference', () => {
  assert.equal(API_OPERATION_COUNT, reference['x-hellobooks-generated'].coverage.totalOperations);
  assert.deepEqual([...new Set(API_RESOURCES.map((r) => r.category))].sort(), [...API_CATEGORIES].sort());
});

test('authenticated surface: operations and scopes match the reference', () => {
  assert.deepEqual(resource('expenseReceipt').operations.slice().sort(), ['List', 'Restore', 'Update']);
  assert.deepEqual(resource('employee').scopes.slice().sort(), ['payroll:read', 'payroll:write']);
  assert.ok(resource('customerCreditCard').scopes.every((s) => s.startsWith('paymentmethods:')));
  const published = new Set(OAUTH_SCOPES.map((s) => s.scope));
  for (const r of API_RESOURCES) for (const s of r.scopes) assert.ok(published.has(s), `${r.name}: ${s}`);
  for (const invented of ['settings:read', 'recurring:read']) assert.ok(!published.has(invented));
});

test('authenticated surface: MCP tool names are unique and counts are derived', () => {
  const tools = MCP_TOOL_DOMAINS.flatMap((d) => d.tools);
  assert.equal(new Set(tools).size, tools.length);
  assert.equal(MCP_TOOL_TOTAL, tools.length);
  for (const d of run({ surface: 'mcp' }).mcp!.domains) assert.equal(d.toolCount, d.tools!.length);
});

test('authenticated surface: a filter narrows the answer to the side it applies to', () => {
  const banking = run({ domain: 'Banking' });
  assert.deepEqual(banking.mcp!.domains.map((d) => d.key), ['banking']);
  assert.equal(banking.api, undefined);
  assert.equal(run({ domain: 'invoice' }).mcp!.domains[0].key, 'invoices');
  const sales = run({ category: 'Sales' });
  assert.equal(sales.mcp, undefined);
  assert.deepEqual(sales.api!.scopes.map((s) => s.scope), ['sales:read', 'sales:write']);
  assert.ok(run({ domain: 'nope' }).mcp!.availableDomains!.includes('invoices'));
});

test('authenticated surface: queries match across naming styles', () => {
  const notes = run({ query: 'credit note' });
  assert.ok(names(notes).includes('salesCreditNote'));
  assert.ok(notes.mcp!.domains.some((d) => d.key === 'sales-credit-notes'));
  assert.ok(names(run({ query: 'bank transactions' })).includes('transaction'));
  assert.ok(!names(run({ query: 'bill' })).includes('agedReceivables'));
  for (const query of ['zzz', '??']) {
    const none = run({ query });
    assert.equal(none.mcp!.matchedDomains + none.api!.matchedResources + none.api!.scopes.length, 0);
  }
});

test('authenticated surface: the default answer is a short overview', () => {
  const overview = run();
  assert.equal(overview.mcp!.domains[0].tools, undefined);
  assert.equal(overview.api!.resources, undefined);
  assert.ok(JSON.stringify(overview).length < 15_000);
});
