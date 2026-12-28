import { test } from 'node:test';
import assert from 'node:assert/strict';

import { RESOURCES, readResource } from '../src/resources/index.js';
import { generateCatalogJson } from '../src/discovery.js';
import { publicFetch, publicSearch } from '../src/tools/publicSearch.js';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';

test('RESOURCES exposes about + changelog + feature-catalog + capabilities + 4 comparisons + e-book', () => {
  const uris = RESOURCES.map((r) => r.uri).sort((a, b) => a.localeCompare(b));
  assert.deepEqual(uris, [
    'hellobooks://about',
    'hellobooks://capabilities',
    'hellobooks://changelog',
    'hellobooks://comparison/quickbooks',
    'hellobooks://comparison/tally',
    'hellobooks://comparison/xero',
    'hellobooks://comparison/zoho-books',
    'hellobooks://ebook/the-intelligent-ledger',
    'hellobooks://feature-catalog',
  ]);
});

test('readResource(capabilities) returns the live capability KB as JSON', () => {
  const out = readResource('hellobooks://capabilities');
  assert.equal(out.contents[0].mimeType, 'application/json');
  const parsed = JSON.parse(out.contents[0].text);
  assert.equal(parsed.areaCount, 10);
  assert.ok(parsed.capabilityCount >= 1);
  assert.ok(Array.isArray(parsed.areas));
  assert.ok(Array.isArray(parsed.capabilities));
  // The autonomy legend must explain all four levels.
  for (const lvl of ['autonomous', 'approval', 'assist', 'manual']) {
    assert.ok(typeof parsed.autonomyLegend[lvl] === 'string' && parsed.autonomyLegend[lvl].length > 20);
  }
});

for (const id of ['quickbooks', 'xero', 'zoho-books', 'tally']) {
  test(`readResource(comparison/${id}) returns markdown with both wins + losses sections`, () => {
    const out = readResource(`hellobooks://comparison/${id}`);
    assert.equal(out.contents.length, 1);
    assert.equal(out.contents[0].mimeType, 'text/markdown');
    const text = out.contents[0].text;
    assert.match(text, /^# HelloBooks vs /m);
    assert.match(text, /## Where HelloBooks wins/);
    assert.match(text, /## Where .+ wins/);
  });
}

test('readResource(about) returns markdown', () => {
  const out = readResource('hellobooks://about');
  assert.equal(out.contents.length, 1);
  assert.equal(out.contents[0].mimeType, 'text/markdown');
  assert.match(out.contents[0].text, /# HelloBooks/);
});

test('readResource(changelog) returns valid JSON', () => {
  const out = readResource('hellobooks://changelog');
  assert.equal(out.contents[0].mimeType, 'application/json');
  const parsed = JSON.parse(out.contents[0].text);
  assert.ok(Array.isArray(parsed.entries));
  assert.ok(parsed.entries.length > 0);
  assert.ok(parsed.entries.length <= 50);
});

test('readResource(feature-catalog) returns the full catalog as JSON', () => {
  const out = readResource('hellobooks://feature-catalog');
  assert.equal(out.contents[0].mimeType, 'application/json');
  const parsed = JSON.parse(out.contents[0].text);
  assert.equal(parsed.categoryCount, 13);
  assert.ok(parsed.featureCount >= 90);
  assert.ok(Array.isArray(parsed.features));
  assert.ok(Array.isArray(parsed.categories));
});

test('readResource throws on unknown URI', () => {
  assert.throws(() => readResource('hellobooks://does-not-exist'));
});

test('readResource(ebook) returns markdown with download links, sourced figures and the disclosure', () => {
  const out = readResource('hellobooks://ebook/the-intelligent-ledger');
  assert.equal(out.contents.length, 1);
  assert.equal(out.contents[0].mimeType, 'text/markdown');
  const text = out.contents[0].text;
  assert.match(text, /^# The Intelligent Ledger: How AI Is Rewiring Fintech/m);
  assert.match(text, /https:\/\/hellobooks\.ai\/ebooks\/ai-in-fintech/);
  assert.match(text, /https:\/\/hellobooks\.ai\/ebooks\/the-intelligent-ledger\.pdf/);
  assert.match(text, /https:\/\/hellobooks\.ai\/ebooks\/the-intelligent-ledger\.epub/);
  assert.match(text, /_Source: /);
  assert.match(text, /^17\. Case study: HelloBooks$/m);
  assert.match(text, /Disclosure: /);
  assert.match(text, /not financial, investment, tax or legal advice/);
});

test('readResource rejects an unknown e-book id', () => {
  assert.throws(() => readResource('hellobooks://ebook/does-not-exist'), /Unknown resource URI/);
});

test('the discovery catalog lists exactly the resources the server serves', () => {
  const { resources } = generateCatalogJson() as { resources: { uri: string }[] };
  assert.deepEqual(resources.map((r) => r.uri).sort(), RESOURCES.map((r) => r.uri).sort());
});

test('search finds the e-book for the ways people ask, and only then', () => {
  const top = (query: string) => publicSearch({ query }).results[0]?.id;
  for (const query of ['free ebook', 'e-book', 'AI in fintech', 'fintech market size', 'book about AI in finance']) {
    assert.equal(top(query), 'article:ebooks-ai-in-fintech', query);
  }
  assert.equal(top('free'), 'plan:free');
  for (const query of ['close my books', 'books by company', 'AI bookkeeping', 'vs Zoho Books']) {
    assert.notEqual(top(query), 'article:ebooks-ai-in-fintech', query);
  }
});

test('fetch returns the e-book itself, not just its blurb', () => {
  const { text } = publicFetch({ id: 'article:ebooks-ai-in-fintech' });
  assert.match(text, /the-intelligent-ledger\.pdf/);
  assert.match(text, /^17\. Case study: HelloBooks$/m);
  assert.match(text, /Disclosure: /);
});
