import { test } from 'node:test';
import assert from 'node:assert/strict';

// Pin both feeds to baked data so these run deterministically offline.
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';

import { featureSearch } from '../src/tools/featureSearch.js';
import { searchHsn } from '../src/tools/searchHsn.js';
import { searchDocs } from '../src/tools/searchDocs.js';
import { HSN_CATALOG, hsnToCatalog } from '../src/data/hsnCodes.js';
import BAKED_HSN from '../src/data/hsnCodes.json' with { type: 'json' };
import { EXTRA_SERVICES, HSN_RATE_NOTES } from '../src/data/hsnRateNotes.js';
import { getHsnCatalog, refreshHsnFromFeed, __resetHsnCacheForTests } from '../src/hsnFeed.js';
import { getKbMeta, getKbPassages, refreshKbFromFeed, __resetKbCacheForTests } from '../src/knowledgeBaseFeed.js';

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

// ─── GST rate corrections ───────────────────────────────────────────────────

const byCode = (code: string) => {
  const row = searchHsn({ query: code }).results.find((r) => r.code === code);
  assert.ok(row, `${code} must be in the catalog`);
  return row;
};

test('GST 2.0 rates follow the 56th Council annexure, not the stale feed values', () => {
  const expected: Record<string, number> = {
    '1704': 5, '1806': 5, '1901': 5, '1902': 5, '1905': 5, '190531': 5, '2101': 5, '2106': 5,
    '2201': 5, '3305': 5, '3306': 5, '3401': 5, '2701': 18, '2523': 18, '8415': 18, '2402': 40,
  };
  for (const [code, rate] of Object.entries(expected)) assert.equal(byCode(code).gstRate, rate, code);
});

test('rates the feed gets wrong are corrected to the notified schedules', () => {
  const expected: Record<string, number> = { '0101': 5, '0712': 0, '9998': 18, '9999': 18, '9968': 18 };
  for (const [code, rate] of Object.entries(expected)) assert.equal(byCode(code).gstRate, rate, code);
});

test('courier is answered as courier, not as 5% goods transport', () => {
  for (const query of ['courier', 'courier services', 'GST rate on courier']) {
    const r = searchHsn({ query }).results;
    assert.deepEqual([r[0]?.code, r[0]?.gstRate], ['9968', 18], query);
    assert.ok(!r.some((x) => x.code === '9965'), query);
  }
});

test('an extra service gives way to the feed once the feed carries it', () => {
  const rows = hsnToCatalog({
    version: 'x', note: 'n', items: [], sac: [{ code: '9968', level: 4, description: 'Courier', gst: 5 }],
  }).codes.filter((r) => r.code === '9968');
  assert.deepEqual(rows.map((r) => [r.description, r.gst]), [['Courier', 5]]);
});

test('a nil rate that depends on a condition says so', () => {
  for (const code of ['0202', '0303', '0409', '0713', '1001', '1006', '100630', '1101', '1102', '0207']) {
    assert.match(byCode(code).rateNote ?? '', /5% when pre-packaged and labelled/, code);
  }
  assert.match(byCode('4901').rateNote ?? '', /leaflets.*5%/);
  for (const code of ['9986', '9992', '9993']) assert.match(byCode(code).rateNote ?? '', /18%/, code);
});

test('alcohol for drinking is outside GST, not 40%', () => {
  for (const code of ['2203', '2208']) {
    const row = byCode(code);
    assert.equal(row.gstRate, null);
    assert.equal(row.gstLabel, 'Outside GST');
    assert.match(row.rateNote ?? '', /excise and VAT/);
  }
});

test('headings with split rates say so', () => {
  assert.match(byCode('6109').rateNote ?? '', /2,500/);
  assert.match(byCode('8703').rateNote ?? '', /40%/);
  assert.match(byCode('2710').rateNote ?? '', /outside GST/);
  assert.equal(byCode('6403').gstRate, byCode('6404').gstRate, 'both footwear headings share one rule');
});

test('a correction retires itself once the feed rate changes', () => {
  const withRate = (gst: number) => hsnToCatalog({
    version: 'x', note: 'n', sac: [], items: [{ code: '1905', level: 4, description: 'Biscuits', gst }],
  }).codes[0].gst;
  assert.equal(withRate(18), 5);
  assert.equal(withRate(12), 12);
});

test('every correction and note targets a code in the baked feed', () => {
  const rates = new Map([...BAKED_HSN.items, ...BAKED_HSN.sac, ...EXTRA_SERVICES].map((r) => [r.code, r.gst]));
  for (const [code, n] of Object.entries(HSN_RATE_NOTES)) {
    assert.ok(rates.has(code), `${code} is not in the feed`);
    if (n.correct) assert.equal(rates.get(code), n.correct.from, `${code}: correction no longer needed`);
  }
});

// ─── search quality ─────────────────────────────────────────────────────────

test('search_hsn answers natural questions, plurals and everyday words', () => {
  const top = (query: string) => searchHsn({ query }).results[0]?.code;
  assert.equal(top('what is the hsn code for laptop?'), '847130');
  assert.equal(top('laptops'), '847130');
  assert.equal(top('gst rate on biscuits'), '1905');
  assert.equal(top('cotton tshirt'), '610910');
  assert.equal(top('mobile phone'), '851713');
  assert.equal(top('software development'), '9983');
  assert.ok(['6403', '6404'].includes(top('shoes')));
});

test('search_hsn matches whole words, not letters inside other words', () => {
  assert.deepEqual(searchHsn({ query: 'car' }).results.map((r) => r.code), ['8703']);
  assert.equal(searchHsn({ query: 'ice' }).count, 0); // was "Rice", "spices", "services"
  assert.equal(searchHsn({ query: 'of' }).count, 0);
});

test('search_hsn accepts written-out, longer and retired codes', () => {
  const first = (query: string) => searchHsn({ query }).results[0];
  assert.equal(first('HSN 8517').code, '8517');
  assert.equal(first('0101.21').code, '0101');
  assert.deepEqual([first('998314').code, first('998314').matchType], ['9983', 'parent-code']);
  assert.deepEqual([first('8517 12').code, first('8517 12').matchType], ['851713', 'replaced-code']);
  assert.ok(searchHsn({ query: '61' }).results.every((r) => r.code.startsWith('61')));
  assert.ok(!('keywords' in first('8517')));
});

test('search_docs ignores filler words and off-topic questions', () => {
  assert.match(searchDocs({ query: 'how to record bulk bill payments' }).results[0].title, /bulk bill payments/i);
  assert.match(searchDocs({ query: 'how do I set up GST?' }).results[0].title, /GST/);
  assert.ok(searchDocs({ query: 'how do I reconcile a bank transaction?' }).count > 0);
  assert.equal(searchDocs({ query: 'what is the weather in paris' }).count, 0);
  assert.equal(searchDocs({ query: 'how do I use HelloBooks' }).count, 0);
});

// ─── feed safety ────────────────────────────────────────────────────────────

async function withFeed(body: unknown, run: () => Promise<void>) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify(body))) as typeof fetch;
  delete process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED;
  delete process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED;
  try {
    await run();
  } finally {
    globalThis.fetch = realFetch;
    process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
    process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';
    __resetHsnCacheForTests();
    __resetKbCacheForTests();
  }
}

test('live HSN data is corrected too, and malformed rows are dropped', async () => {
  const items = [...BAKED_HSN.items, { code: null, description: 'broken', gst: 5 }, { code: '0102' }];
  await withFeed({ ...BAKED_HSN, version: 'live-test', items }, async () => {
    await refreshHsnFromFeed();
    const catalog = getHsnCatalog();
    assert.equal(catalog.version, 'live-test');
    assert.equal(catalog.codes.length, HSN_CATALOG.codes.length);
    assert.equal(byCode('1905').gstRate, 5);
  });
});

test('an empty HSN feed does not displace the baked set', async () => {
  await withFeed({ version: 'empty', note: '', items: [], sac: [] }, async () => {
    await refreshHsnFromFeed();
    assert.equal(getHsnCatalog().codes.length, HSN_CATALOG.codes.length);
  });
});

test('KB feed keeps valid docs pages only', async () => {
  const url = 'https://hellobooks.ai/docs/knowledge-base/a';
  const article = { slug: 'a', title: 'A', category: 'c', summary: 's', keywords: [], url };
  const passage = { slug: 'a', id: 'a:1', title: 'A', heading: 'H', text: 't', url };
  await withFeed({
    articles: [article, { ...article, keywords: undefined }, { ...article, url: 'https://example.com/a' }],
    passages: [passage, { ...passage, text: undefined }, { ...passage, url: 'https://example.com/a' }],
  }, async () => {
    await refreshKbFromFeed();
    assert.equal(getKbPassages().length, 1);
    assert.equal(getKbMeta().articleCount, 1);
    assert.equal(getKbMeta().dataSource, 'live');
  });
});

test('a number beside letters in another script is not read as an HSN code', () => {
  const hsn = (query: string) => featureSearch({ query, limit: 5 }).results.filter((h) => h.source === 'hsn');
  assert.deepEqual(hsn('ภ.พ.30'), []);
  assert.ok(hsn('3004').length > 0);
});
