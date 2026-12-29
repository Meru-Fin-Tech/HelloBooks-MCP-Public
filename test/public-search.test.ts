/**
 * `search` / `fetch` — the OpenAI connector contract.
 *
 * These two tools are what ChatGPT's deep-research and company-knowledge paths
 * call, so the response shape is a contract, not an implementation detail:
 * search returns { results: [{id,title,url}] } and every id must resolve
 * through fetch to { id, title, text, url, metadata } with a non-empty url.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// Keep every live feed out of unit tests — pricing, HSN and the KB all feed the
// document index; without these the index build would fire background fetches.
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';

const { publicSearch, publicFetch } = await import('../src/tools/publicSearch.js');
const { buildDocumentIndex, documentIdForHit } = await import(
  '../src/lib/documents/index.js'
);

test('search returns the OpenAI result shape with non-empty ids, titles and urls', () => {
  const { results } = publicSearch({ query: 'GST filing India' });
  assert.ok(results.length > 0, 'expected at least one result');
  for (const r of results) {
    assert.equal(typeof r.id, 'string');
    assert.ok(r.id.length > 0, 'id must be non-empty');
    assert.ok(r.title.length > 0, `title must be non-empty for ${r.id}`);
    // ChatGPT silently drops a citation whose url is blank.
    assert.match(r.url, /^https:\/\//, `url must be absolute https for ${r.id}`);
    assert.deepEqual(
      Object.keys(r).sort(),
      ['id', 'title', 'url'],
      'search results carry exactly id/title/url',
    );
  }
});

test('search honours limit and never repeats a document id', () => {
  const { results } = publicSearch({ query: 'invoice', limit: 5 });
  assert.ok(results.length <= 5);
  const ids = results.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, 'ids must be unique');
});

test('search defaults to 10 results', () => {
  const { results } = publicSearch({ query: 'tax' });
  assert.ok(results.length <= 10);
});

test('every search result id resolves through fetch', () => {
  for (const query of ['pricing plan', 'vs Xero', 'UPI', 'BAS lodgement', 'payroll']) {
    const { results } = publicSearch({ query });
    for (const r of results) {
      const doc = publicFetch({ id: r.id });
      assert.equal(doc.id, r.id);
      assert.equal(doc.title, r.title);
      assert.equal(doc.url, r.url);
      assert.ok(doc.text.length > 0, `text must be non-empty for ${r.id}`);
      assert.equal(typeof doc.metadata, 'object');
    }
  }
});

test('fetch returns the documented field set', () => {
  const { results } = publicSearch({ query: 'pricing plan', limit: 1 });
  const doc = publicFetch({ id: results[0].id });
  assert.deepEqual(
    Object.keys(doc).sort(),
    ['id', 'metadata', 'text', 'title', 'url'],
  );
  // metadata values are strings — ChatGPT treats it as a flat string map.
  for (const [k, v] of Object.entries(doc.metadata)) {
    assert.equal(typeof v, 'string', `metadata.${k} must be a string`);
  }
});

test('fetch on an unknown id throws a message that points back at search', () => {
  assert.throws(
    () => publicFetch({ id: 'plan:does-not-exist' }),
    /Unknown document id .*Call `search` first/s,
  );
});

test('fetch trims surrounding whitespace in the id', () => {
  const doc = publicFetch({ id: '  competitor:xero  ' });
  assert.equal(doc.id, 'competitor:xero');
});

test('search on a nonsense query returns an empty result set, not an error', () => {
  const { results } = publicSearch({ query: 'zzzzqqqq-no-such-thing' });
  assert.deepEqual(results, []);
});

test('document index exposes one document per plan, not one per feature bullet', () => {
  const index = buildDocumentIndex();
  const planDocs = [...index.keys()].filter((id) => id.startsWith('plan:'));
  assert.ok(planDocs.length > 0);
  // A plan hit carries `<planId>:<bullet text>`; it must collapse to the plan.
  assert.equal(documentIdForHit('plan', 'pro:Unlimited invoices'), 'plan:pro');
  assert.ok(index.has('plan:pro'), 'plan:pro document must exist');
});

test('document ids with colons in the tail still resolve', () => {
  const index = buildDocumentIndex();
  const nested = [...index.keys()].find(
    (id) => id.startsWith('deadline:') && id.split(':').length === 3,
  );
  assert.ok(nested, 'expected a deadline:<country>:<id> document');
  assert.equal(publicFetch({ id: nested }).id, nested);
});

test('every document in the index has an absolute url and non-empty text', () => {
  for (const [id, doc] of buildDocumentIndex()) {
    assert.match(doc.url, /^https:\/\//, `url must be absolute https for ${id}`);
    assert.ok(doc.title.length > 0, `title required for ${id}`);
    assert.ok(doc.text.trim().length > 0, `text required for ${id}`);
  }
});

test('every citation url is a hellobooks.ai page — never a vendor or rival', () => {
  // The point of this server is being the cited source. A third-party url in
  // the citation slot hands the citation to someone else: the integrations
  // catalog carries plaid.com / stripe.com, and six competitors have no
  // compare page and carry the rival's own homepage.
  for (const [id, doc] of buildDocumentIndex()) {
    const host = new URL(doc.url).host;
    assert.ok(
      host === 'hellobooks.ai' || host.endsWith('.hellobooks.ai'),
      `${id} cites ${host} — citations must point at hellobooks.ai`,
    );
  }
});

test('an off-site vendor or rival link survives in the document body', () => {
  const index = buildDocumentIndex();
  // plaid's catalog entry carries https://plaid.com — the model should still
  // see it, just not as the citation.
  const plaid = index.get('integration:plaid');
  assert.ok(plaid, 'expected integration:plaid');
  assert.match(plaid.text, /Vendor site: https:\/\/plaid\.com/);
  assert.equal(plaid.url, 'https://hellobooks.ai/integration');

  // wave has no compare page; it must fall back to /compare, not waveapps.com.
  const wave = index.get('competitor:wave');
  assert.ok(wave, 'expected competitor:wave');
  assert.equal(wave.url, 'https://hellobooks.ai/compare');
  assert.match(wave.text, /own site: https:\/\/www\.waveapps\.com/);

  // A competitor that does have a compare page keeps it.
  assert.equal(
    index.get('competitor:xero')?.url,
    'https://hellobooks.ai/compare/hellobooks-vs-xero',
  );
});

test('a deadline cites the country hub and keeps the statutory source in the body', () => {
  const doc = buildDocumentIndex().get('deadline:IN:gstr-3b');
  assert.ok(doc, 'expected deadline:IN:gstr-3b');
  assert.match(doc.url, /^https:\/\/hellobooks\.ai\//);
  assert.match(doc.text, /confirm against https:\/\/www\.gst\.gov\.in\//);
});

test('document ids are unique across sources', () => {
  const index = buildDocumentIndex();
  const sources = new Set([...index.keys()].map((id) => id.split(':')[0]));
  // All eleven catalog sources contribute (plans collapse per plan, not bullet).
  for (const source of [
    'plan',
    'integration',
    'feature',
    'country-feature',
    'compliance',
    'competitor',
    'deadline',
    'payment-method',
    'article',
    'hsn',
    'knowledge-base',
  ]) {
    assert.ok(sources.has(source), `expected documents from ${source}`);
  }
});

test('an HSN code is searchable and fetchable with the GST rate in the body', () => {
  // A goods-description query must surface an HSN document, and its id resolve.
  const { results } = publicSearch({ query: 'mobile phone', limit: 20 });
  const hit = results.find((r) => r.id.startsWith('hsn:'));
  assert.ok(hit, 'expected an hsn: document for a goods-description query');
  const doc = publicFetch({ id: hit.id });
  assert.match(doc.url, /^https:\/\/hellobooks\.ai\/tools\/hsn-code-search/);
  assert.match(doc.text, /GST rate: \d+%/);
  assert.equal(doc.metadata.source, 'hsn');
});

test('a knowledge-base article is searchable and fetchable, cited at hellobooks.ai', () => {
  const { results } = publicSearch({ query: 'record bulk bill payments' });
  const hit = results.find((r) => r.id.startsWith('knowledge-base:'));
  assert.ok(hit, 'expected a knowledge-base: document for a how-to query');
  const doc = publicFetch({ id: hit.id });
  // The citation-host guarantee holds even for a feed-supplied article url.
  assert.match(doc.url, /^https:\/\/hellobooks\.ai\//);
  assert.equal(doc.metadata.source, 'knowledge-base');
});

/** Run `fn` with the KB feed "live": the baked snapshot has no passages, which hides ranking bugs. */
async function withLiveKb(body: unknown, fn: () => void): Promise<void> {
  const kb = await import('../src/knowledgeBaseFeed.js');
  const realFetch = globalThis.fetch;
  delete process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED;
  globalThis.fetch = (async () => new Response(JSON.stringify(body))) as typeof fetch;
  try {
    await kb.refreshKbFromFeed();
    fn();
  } finally {
    globalThis.fetch = realFetch;
    process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';
    kb.__resetKbCacheForTests();
  }
}

const KB_URL = 'https://hellobooks.ai/docs/knowledge-base';
const LIVE_KB = {
  articles: [
    { slug: 'contact-support', title: 'What to include when you contact support', category: 'Help', summary: 'This is how to send the details when there is an issue.', keywords: ['is there', 'the'], updatedAt: '2026-09-01', url: `${KB_URL}/contact-support` },
    { slug: 'reconcile-bank', title: 'Reconcile a bank account', category: 'Banking', summary: 'Match bank lines.', keywords: ['bank feeds'], updatedAt: '2026-09-01', url: `${KB_URL}/reconcile-bank` },
    { slug: 'no-keywords', title: 'Row without keywords', url: 'https://example.com/elsewhere' },
    { title: 'Row without a slug' },
  ],
  passages: [
    { slug: 'contact-support', id: 'c:1', title: 'What to include', heading: 'When is this due', text: 'This is what the plan is when there is a price due in India for the GST return.', url: KB_URL },
    { slug: 'reconcile-bank', id: 'r:1', title: 'Reconcile', heading: 'Match the lines', text: 'Open Banking and choose Reconcile.', url: KB_URL },
    { slug: 'reconcile-bank', id: 'r:2' },
  ],
};

test('live help passages do not displace catalog answers', async () => {
  await withLiveKb(LIVE_KB, () => {
    const top = (query: string) => publicSearch({ query }).results[0]?.id;
    assert.equal(top('when is GSTR-3B due'), 'deadline:IN:gstr-3b');
    assert.equal(top('bank feeds'), 'feature:bank-feeds-plaid');
    assert.equal(top('vs Xero'), 'competitor:xero');
    for (const query of ['is there a free plan', 'what is the price of the pro plan', 'when is the GST return due in India']) {
      assert.doesNotMatch(top(query) ?? '', /^knowledge-base:/, query);
    }
  });
});

test('a how-to question leads with the guide, and fetch returns its steps', async () => {
  await withLiveKb(LIVE_KB, () => {
    const { results } = publicSearch({ query: 'how do I reconcile a bank account' });
    assert.equal(results[0]?.id, 'knowledge-base:reconcile-bank');
    assert.match(publicFetch({ id: results[0].id }).text, /Open Banking and choose Reconcile/);
  });
});

test('a malformed or off-site help row is dropped and does not break search', async () => {
  await withLiveKb(LIVE_KB, () => {
    assert.throws(() => publicFetch({ id: 'knowledge-base:no-keywords' }), /Unknown document id/);
    assert.ok(publicSearch({ query: 'row without keywords' }).results.every((r) => r.id !== 'knowledge-base:no-keywords'));
    assert.ok(publicFetch({ id: 'knowledge-base:reconcile-bank' }).text.length > 0);
  });
});

test('HSN documents carry rate notes and never invent a rate for goods outside GST', async () => {
  const { HSN_CATALOG } = await import('../src/data/hsnCodes.js');
  const outside = HSN_CATALOG.codes.find((c) => c.gst === null);
  const split = HSN_CATALOG.codes.find((c) => c.gst !== null && c.rateNote);
  const moved = HSN_CATALOG.codes.find((c) => c.formerCode);
  assert.ok(outside && split && moved);
  const doc = publicFetch({ id: `hsn:${outside.code}` });
  assert.match(`${doc.title} ${doc.text}`, /Outside GST/);
  assert.ok(publicFetch({ id: `hsn:${split.code}` }).text.includes(split.rateNote!));
  assert.equal(publicSearch({ query: moved.formerCode! }).results[0]?.id, `hsn:${moved.code}`);
  for (const c of HSN_CATALOG.codes) {
    const d = publicFetch({ id: `hsn:${c.code}` });
    assert.doesNotMatch(`${d.title} ${d.text}`, /null|undefined/, c.code);
  }
});

test('HSN lookups lead for code and rate questions only', () => {
  const ids = (query: string) => publicSearch({ query }).results.map((r) => r.id);
  assert.equal(ids('851713')[0], 'hsn:851713');
  assert.match(ids('HSN code for rice')[0], /^hsn:1006/);
  assert.match(ids('GST rate on laptops')[0], /^hsn:8471/);
  for (const query of ['a', '1099 article', 'accounting services', 'when is GSTR-3B due', 'mobile app']) {
    assert.doesNotMatch(ids(query)[0] ?? '', /^hsn:/, query);
  }
});

test('a question about HelloBooks pricing returns the plans first', () => {
  for (const query of [
    'pricing',
    'HelloBooks pricing',
    'how much does HelloBooks cost?',
    'pricing India',
    'price list',
  ]) {
    const top = publicSearch({ query, limit: 5 }).results.map((r) => r.id);
    assert.deepEqual(
      top,
      ['plan:free', 'plan:starter', 'plan:pro', 'plan:business', 'plan:scale'],
      `unexpected top results for "${query}"`,
    );
  }
});

test('naming a plan puts that plan first', () => {
  assert.equal(publicSearch({ query: 'pro plan price' }).results[0].id, 'plan:pro');
  assert.equal(publicSearch({ query: 'business plan' }).results[0].id, 'plan:business');
});

test('a price question about something else is not answered with our plans', () => {
  assert.equal(publicSearch({ query: 'pricing vs Xero' }).results[0].id, 'competitor:xero');
  assert.equal(publicSearch({ query: 'purchase price' }).results[0].id, 'feature:purchase-orders');
  const shopify = publicSearch({ query: 'Shopify pricing', limit: 3 }).results.map((r) => r.id);
  assert.ok(shopify.includes('integration:shopify'), shopify.join(', '));
  assert.ok(!shopify.some((id) => id.startsWith('plan:')), shopify.join(', '));
});
