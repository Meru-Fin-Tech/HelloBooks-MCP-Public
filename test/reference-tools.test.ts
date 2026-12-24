import { test } from 'node:test';
import assert from 'node:assert/strict';

// Pin both feeds to baked data so these run deterministically offline.
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';

import { searchHsn } from '../src/tools/searchHsn.js';
import { searchDocs } from '../src/tools/searchDocs.js';
import { HSN_CATALOG } from '../src/data/hsnCodes.js';

// ─── search_hsn ────────────────────────────────────────────────────────────

test('search_hsn exact code match returns that code first', () => {
  const r = searchHsn({ query: '0101' });
  assert.ok(r.count >= 1);
  assert.equal(r.results[0].code, '0101');
  assert.equal(r.results[0].kind, 'goods');
  assert.equal(r.results[0].gstLabel, `${r.results[0].gstRate}%`);
});

test('search_hsn matches on description terms', () => {
  const r = searchHsn({ query: 'horses' });
  assert.ok(r.results.some((x) => x.description.toLowerCase().includes('horses')));
});

test('search_hsn kind filter returns only that kind', () => {
  const r = searchHsn({ query: '99', kind: 'service', limit: 50 });
  assert.ok(r.count >= 1);
  assert.ok(r.results.every((x) => x.kind === 'service'));
});

test('search_hsn respects limit and reports totalMatches separately', () => {
  const r = searchHsn({ query: 'services', limit: 3 });
  assert.ok(r.count <= 3);
  assert.ok(r.totalMatches >= r.count);
});

test('search_hsn carries the dataset disclaimer and catalog size', () => {
  const r = searchHsn({ query: '0101' });
  assert.ok(r.disclaimer.length > 0);
  assert.equal(r.catalogSize, HSN_CATALOG.codes.length);
  assert.equal(r._meta.dataSource, 'static-fallback'); // feed disabled -> baked
});

test('search_hsn returns nothing for a nonsense query', () => {
  const r = searchHsn({ query: 'zzzznotacode' });
  assert.equal(r.count, 0);
  assert.equal(r.results.length, 0);
});

// ─── search_docs (baked articles; passages come from the live feed) ──────────

test('search_docs finds a help article and cites a hellobooks.ai docs URL', () => {
  const r = searchDocs({ query: 'payment' });
  assert.ok(r.count >= 1);
  for (const hit of r.results) {
    assert.ok(hit.url.startsWith('https://hellobooks.ai/docs'), `bad url: ${hit.url}`);
    assert.ok(hit.title.length > 0);
    assert.ok(hit.snippet.length > 0);
  }
});

test('search_docs respects limit and reports totalMatches', () => {
  const r = searchDocs({ query: 'invoice', limit: 2 });
  assert.ok(r.count <= 2);
  assert.ok(r.totalMatches >= r.count);
});

test('search_docs surfaces the answer policy and support email', () => {
  const r = searchDocs({ query: 'bank feed' });
  assert.ok(r.answerPolicy.length > 0);
  assert.match(r.supportEmail, /@/);
  assert.equal(r._meta.dataSource, 'static-fallback'); // feed disabled -> baked
  assert.equal(r._meta.passageCount, 0); // no passages baked
});

test('search_docs returns nothing for a nonsense query', () => {
  const r = searchDocs({ query: 'zzzznotahelptopic' });
  assert.equal(r.count, 0);
});
