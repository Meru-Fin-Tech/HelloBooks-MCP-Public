/**
 * Thailand country support (gap-audit #25).
 *
 * Thailand was present in the matrix only as a generic `vocab` row; its real
 * PP.30 VAT capability (built in the product, documented on hellobooks.ai/th)
 * was invisible. These tests pin the curated profile AND the honesty guards:
 * the owner's /th page covers PP.30 VAT but NOT withholding tax (PND) and lists
 * Revenue Department e-filing as "coming soon" — the MCP must match that and
 * never overclaim.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// Keep live feeds out of unit tests.
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';

const { countrySupport } = await import('../src/tools/countrySupport.js');
const { featureSearch } = await import('../src/tools/featureSearch.js');
const { publicSearch, publicFetch } = await import('../src/tools/publicSearch.js');

test('country_support Thailand returns the curated PP.30 VAT profile', () => {
  const r = countrySupport({ country: 'TH' });
  assert.equal(r.count, 1);
  const th = r.countries[0];
  assert.equal(th.country, 'TH');
  assert.equal(th.countryName, 'Thailand');
  assert.equal(th.defaultCurrency, 'THB');
  assert.equal(th.marketingUrl, 'https://hellobooks.ai/th');

  // Real VAT capability is surfaced, not the 2 generic vocab features.
  const keys = new Set(th.features.map((f) => f.key));
  assert.ok(keys.has('th-pp30'), 'PP.30 VAT return feature must be present');
  assert.ok(keys.has('th-vat-7'), '7% VAT computation feature must be present');
  const featureText = th.features.map((f) => `${f.label} ${f.description}`).join(' ');
  assert.match(featureText, /7%/);
});

test('country_support Thailand is honest: PP.30 live, RD e-filing coming-soon, PND not claimed', () => {
  const th = countrySupport({ country: 'TH' }).countries[0];

  // PP.30 return preparation is live; direct Revenue Department e-filing is not.
  assert.ok(
    th.compliance.some((f) => f.key === 'rd-vat-pp30' && f.status === 'live'),
    'PP.30 VAT return preparation must be live',
  );
  assert.ok(
    th.compliance.some((f) => f.key === 'rd-vat-efiling' && f.status === 'coming-soon'),
    'Revenue Department e-filing must be coming-soon, not live',
  );

  // The owner's /th page does NOT claim withholding-tax (PND) support — the MCP
  // must not invent it. PND may appear ONLY in the coverageNote's "not covered"
  // note, never as a feature or compliance framework.
  const featureCompBlob = `${th.features.map((f) => `${f.label} ${f.description}`).join(' ')} ${th.compliance.map((c) => `${c.key} ${c.label}`).join(' ')}`;
  assert.doesNotMatch(featureCompBlob, /PND/i,
    'PND must not be claimed as a Thailand feature or compliance framework');
  assert.match(th.coverageNote ?? '', /PND\)? returns are not yet covered/i);
  assert.match(th.coverageNote ?? '', /not advertised as live filing/i);

  // Thailand stays a localized (vocab) market, not promoted to a priced tier.
  assert.equal(th.supportTier, 'vocab');
});

test('feature_search surfaces Thailand PP.30 VAT', () => {
  const r = featureSearch({ query: 'Thailand PP.30 VAT', limit: 20 });
  assert.ok(
    r.results.some((h) => h.source === 'country-feature' && /thailand|PP\.30|VAT/i.test(`${h.label} ${h.context ?? ''}`)),
    'expected a Thailand country-feature hit for a PP.30 VAT query',
  );
});

test('the fetched PP.30 document says the user files the return themselves', () => {
  // `fetch` does not return coverageNote, so the caveat must be in the document.
  const doc = publicFetch({ id: 'country-feature:TH:th-pp30' });
  assert.match(doc.text, /file it yourself/i);
  assert.match(doc.text, /e-filing from HelloBooks is not live/i);
});

test('Thailand keeps the AI categorization feature the generic row had', () => {
  const th = countrySupport({ country: 'TH' }).countries[0];
  assert.ok(th.features.some((f) => f.key === 'th-ai-categorization'));
});

test('search ranks PP.30 first for Thai VAT questions, however it is written', () => {
  for (const query of ['Thailand PP.30 VAT', 'Thai VAT return', 'PP30', 'ภ.พ.30']) {
    const { results } = publicSearch({ query, limit: 5 });
    assert.equal(results[0]?.id, 'country-feature:TH:th-pp30', query);
  }
});

test('a query naming a country gets no other country\'s deadlines', () => {
  const deadlines = (query: string) =>
    featureSearch({ query, limit: 50 }).results
      .filter((h) => h.source === 'deadline')
      .map((h) => h.id.split(':')[0]);
  assert.deepEqual(deadlines('Thailand VAT return'), []);
  assert.deepEqual([...new Set(deadlines('GST return in India'))], ['IN']);
  // No country named: unchanged. The pronoun "us" is not the United States.
  assert.ok(deadlines('VAT return').includes('GB'));
  assert.ok(deadlines('tell us about the VAT return').includes('GB'));
});

test('a named country keeps its own deadlines and drops the rest', () => {
  const deadlines = (query: string) =>
    featureSearch({ query, limit: 20 }).results.filter((h) => h.source === 'deadline').map((h) => h.id);
  const nz = deadlines('NZ GST return');
  assert.ok(nz.length > 0 && nz.every((id) => id.startsWith('NZ:')), nz.join());
  // "CA" here is a chartered accountant, not Canada.
  assert.ok(deadlines('GSTR-3B for my CA').includes('IN:gstr-3b'));
});
