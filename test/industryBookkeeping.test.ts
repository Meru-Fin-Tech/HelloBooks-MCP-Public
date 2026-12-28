/**
 * industry_bookkeeping_faq + list_industries — deterministic lookups over the
 * generated 103-industry snapshot. Covers exact-id, name substring, free-text
 * query + alternatives, no-match suggestions, the section filter, the country
 * pointer, the mandatory YMYL disclaimer, and snapshot integrity.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  industryBookkeeping,
  availableInCountry,
  SECTION_KEYS,
} from '../src/tools/industryBookkeeping.js';
import { COMPLIANCE_DEADLINES } from '../src/data/complianceDeadlines.js';
import { featureSearch } from '../src/tools/featureSearch.js';
import { buildDocumentIndex } from '../src/lib/documents/index.js';
import { applyProseFixes } from '../scripts/lib/industryProseFixes.js';
import { listIndustries } from '../src/tools/listIndustries.js';
import {
  INDUSTRY_BOOKKEEPING,
  INDUSTRY_BOOKKEEPING_META,
} from '../src/data/industryBookkeeping.js';

const DISCLAIMER_FRAGMENT = 'confirm current rules with your accountant';

test('snapshot integrity: 103 industries, unique ids, 7 non-empty sections each', () => {
  assert.equal(INDUSTRY_BOOKKEEPING.length, 103);
  assert.equal(INDUSTRY_BOOKKEEPING.length, INDUSTRY_BOOKKEEPING_META.count);
  const ids = new Set(INDUSTRY_BOOKKEEPING.map((b) => b.id));
  assert.equal(ids.size, 103, 'industry ids must be unique');
  for (const b of INDUSTRY_BOOKKEEPING) {
    assert.ok(b.name && b.sector && b.costingMethod && b.inventoryMode && b.revRecognition, `${b.id} missing a scalar field`);
    assert.ok(b.slug.startsWith('bookkeeping-for-'), `${b.id} slug shape`);
    for (const k of SECTION_KEYS) {
      assert.ok(typeof b.sections[k] === 'string' && b.sections[k].length > 0, `${b.id}.${k} empty`);
    }
  }
});

test('exact id hit (case-insensitive) returns that industry with full sections', () => {
  const r = industryBookkeeping({ industry: 'ret.jewel' });
  assert.equal(r.count, 1);
  assert.equal(r.matchedBy, 'id');
  assert.ok('industry' in r && r.industry);
  assert.equal(r.industry.id, 'RET.JEWEL');
  assert.equal(Object.keys(r.industry.sections).length, 7);
  assert.match(r.disclaimer, new RegExp(DISCLAIMER_FRAGMENT));
});

test('name substring returns a best match ranked above alternatives', () => {
  const r = industryBookkeeping({ industry: 'jewellery' });
  assert.equal(r.count, 1);
  assert.equal(r.matchedBy, 'search');
  assert.ok('industry' in r && r.industry);
  assert.equal(r.industry.id, 'RET.JEWEL');
  assert.ok(Array.isArray(r.alternatives));
  assert.ok(r.alternatives.length <= 5);
});

test('free-text query returns best match plus alternatives', () => {
  const r = industryBookkeeping({ query: 'I run a small gold jewellery shop' });
  assert.equal(r.count, 1);
  assert.equal(r.matchedBy, 'search');
  assert.ok('industry' in r && r.industry);
  assert.equal(r.industry.id, 'RET.JEWEL');
});

test('no match returns suggestions, not an error', () => {
  const r = industryBookkeeping({ query: 'qwxzzyplover widget' });
  assert.equal(r.count, 0);
  assert.equal(r.matchedBy, 'none');
  assert.ok('suggestions' in r && Array.isArray(r.suggestions));
  assert.match(r.disclaimer, new RegExp(DISCLAIMER_FRAGMENT));
});

test('section filter returns only the requested section', () => {
  const r = industryBookkeeping({ industry: 'RET.JEWEL', section: 'taxAndCompliance' });
  assert.ok('industry' in r && r.industry);
  const keys = Object.keys(r.industry.sections);
  assert.deepEqual(keys, ['taxAndCompliance']);
});

test('country adds a compliance-deadlines pointer', () => {
  const withCountry = industryBookkeeping({ industry: 'RET.GEN', country: 'IN' });
  assert.ok('countryPointer' in withCountry && /compliance_deadlines/.test(withCountry.countryPointer));
  const without = industryBookkeeping({ industry: 'RET.GEN' });
  assert.ok(!('countryPointer' in without));
});

test('empty call points the caller at list_industries', () => {
  const r = industryBookkeeping({});
  assert.equal(r.count, 0);
  assert.match(r.hint, /list_industries/);
});

test('ranking is deterministic', () => {
  const a = industryBookkeeping({ query: 'retail store inventory' });
  const b = industryBookkeeping({ query: 'retail store inventory' });
  assert.deepEqual(a, b);
});

test('availableInCountry maps AE→UAE and GB→UK', () => {
  const jewel = INDUSTRY_BOOKKEEPING.find((x) => x.id === 'RET.JEWEL')!;
  // RET.JEWEL countries = [IN, UAE, SA, SG]
  assert.equal(availableInCountry(jewel, 'AE'), true, 'AE maps to UAE');
  assert.equal(availableInCountry(jewel, 'IN'), true);
  assert.equal(availableInCountry(jewel, 'SG'), true);
  assert.equal(availableInCountry(jewel, 'GB'), false, 'UK not in list');
  assert.equal(availableInCountry(jewel, 'CA'), false);
  const gen = INDUSTRY_BOOKKEEPING.find((x) => x.id === 'RET.GEN')!;
  assert.equal(gen.countries, 'ALL');
  assert.equal(availableInCountry(gen, 'CA'), true, 'ALL covers every country');
});

test('list_industries: filters, counts, disclaimer', () => {
  const all = listIndustries({});
  assert.equal(all.count, 103);
  assert.match(all.disclaimer, new RegExp(DISCLAIMER_FRAGMENT));

  const retail = listIndustries({ sector: 'retail' });
  assert.ok(retail.count > 0 && retail.count < 103);
  assert.ok(retail.industries.every((i) => /retail|e-commerce/i.test(i.sector)));

  // Every ALL-country industry is available in IN, so IN returns the full set.
  const inOnly = listIndustries({ country: 'IN' });
  assert.equal(inOnly.count, 103);

  // Canada has no catalog-specific industries, so only ALL-country ones match.
  const caOnly = listIndustries({ country: 'CA' });
  const expectedCa = INDUSTRY_BOOKKEEPING.filter((b) => b.countries === 'ALL').length;
  assert.equal(caOnly.count, expectedCa);
  assert.ok(caOnly.count < 103);

  const q = listIndustries({ query: 'jewellery' });
  assert.ok(q.industries.some((i) => i.id === 'RET.JEWEL'));
});

test('every list_industries row carries id, name, sector, countries', () => {
  const { industries } = listIndustries({});
  for (const i of industries) {
    assert.ok(i.id && i.name && i.sector);
    assert.ok(i.countries === 'ALL' || Array.isArray(i.countries));
  }
});

test('everyday descriptions resolve to the right industry', () => {
  const cases: [string, string][] = [
    ['I own a restaurant in Mumbai', 'FB.REST'],
    ['I run a cloud kitchen on Swiggy', 'FB.CLOUD'],
    ['how do I keep the books for a bakery', 'FB.BAKE'],
    ['I am a dentist', 'HC.DENT'],
    ['I am a freelance photographer', 'MED.PHOTO'],
    ['I am a farmer', 'AGRI.CROP'],
    ['hotel owner in Goa', 'HOSP.HOTEL'],
    ['I sell on Amazon and Shopify', 'RET.ECOM'],
    ['I run a coaching institute for students', 'EDU.COACH'],
    ['jewelry shop', 'RET.JEWEL'],
  ];
  for (const [query, id] of cases) {
    const r = industryBookkeeping({ query });
    assert.ok('industry' in r && r.industry, `no match for "${query}"`);
    assert.equal(r.industry.id, id, query);
  }
});

test('trades outside the catalog get suggestions, not a wrong answer', () => {
  for (const query of ['underwater basket weaving', 'I run a car repair garage', 'my small business']) {
    const r = industryBookkeeping({ query });
    assert.equal(r.count, 0, query);
    assert.ok(!('industry' in r), query);
  }
});

test('short names match at a word start, not inside other words', () => {
  const r = industryBookkeeping({ industry: 'it' });
  assert.ok('industry' in r && r.industry);
  assert.equal(r.industry.id, 'TECH.ITES');
});

test('a mistyped id suggests the intended industry', () => {
  const r = industryBookkeeping({ industry: 'RET.JEWELL' });
  assert.equal(r.count, 0);
  assert.ok('suggestions' in r && r.suggestions);
  assert.equal(r.suggestions[0].id, 'RET.JEWEL');
});

test('country says whether the template is offered there', () => {
  const us = industryBookkeeping({ industry: 'RET.JEWEL', country: 'US' });
  assert.ok('industry' in us && us.industry);
  assert.equal(us.industry.offeredInCountry, false);
  const ae = industryBookkeeping({ industry: 'RET.JEWEL', country: 'AE' });
  assert.ok('industry' in ae && ae.industry);
  assert.equal(ae.industry.offeredInCountry, true);
});

test('country pointer never sends the caller to an empty deadlines list', () => {
  for (const country of ['IN', 'US', 'CA', 'GB', 'AU', 'AE', 'SG', 'NZ'] as const) {
    const r = industryBookkeeping({ industry: 'RET.GEN', country });
    assert.ok('countryPointer' in r && r.countryPointer, country);
    const covered = COMPLIANCE_DEADLINES.some((d) => d.country === country);
    assert.match(r.countryPointer, covered ? /call compliance_deadlines/ : /not in the compliance_deadlines catalog/, country);
  }
});

test('product questions in unified search are not answered with industry guides', () => {
  for (const query of [
    'can I connect Shopify to HelloBooks',
    'what is the price of the starter plan',
    'multi currency invoicing',
    'how do I run payroll',
    'tax deadlines in Australia',
    'free accounting app',
  ]) {
    const { results } = featureSearch({ query, limit: 10 });
    assert.deepEqual(results.filter((h) => h.source === 'industry').map((h) => h.id), [], query);
  }
  const trade = featureSearch({ query: 'restaurant', limit: 5 });
  assert.ok(trade.results.some((h) => h.source === 'industry' && h.id === 'FB.REST'));
});

test('industry documents never cite the unpublished guide pages', () => {
  const docs = [...buildDocumentIndex().values()].filter((d) => d.id.startsWith('industry:'));
  assert.equal(docs.length, INDUSTRY_BOOKKEEPING.length);
  for (const d of docs) assert.ok(!d.url.includes('/guides/'), d.id);
});

test('snapshot carries the prose corrections', () => {
  for (const b of INDUSTRY_BOOKKEEPING) assert.deepEqual(applyProseFixes(b), b, b.id);
});

test('revenue-recognition text covers every part of the catalog basis', () => {
  const text = (id: string) =>
    INDUSTRY_BOOKKEEPING.find((b) => b.id === id)!.sections.revenueRecognition;
  assert.match(text('LF.SALON'), /membership fees over the membership term/);
  assert.match(text('RET.ELEC'), /warranties over the warranty period/);
  assert.match(text('FIN.INS'), /persistency-linked commission over time/);
  assert.match(text('FIN.NBFC'), /effective interest rate/);
  for (const b of INDUSTRY_BOOKKEEPING) {
    const prose = b.sections.revenueRecognition.split('(catalog basis:')[0];
    assert.doesNotMatch(prose, /recognise on the \S+ basis/, `${b.id} prints a raw code`);
    if (/percentage.of.completion/.test(prose)) {
      assert.match(b.revRecognition, /POC|Milestone/, `${b.id} is not a percentage-of-completion trade`);
    }
  }
});

test('shared tax text names every supported tax regime, Canada included', () => {
  for (const b of INDUSTRY_BOOKKEEPING.filter((x) => x.countries === 'ALL')) {
    assert.match(b.sections.taxAndCompliance, /Canada GST\/HST/, b.id);
  }
});
