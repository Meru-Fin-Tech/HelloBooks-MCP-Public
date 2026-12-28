/**
 * India rivals (Vyapar, BUSY, Marg, HisabKitab): claims the vendors' own pages
 * contradicted when checked on 2026-12-28 must not come back, and HelloBooks
 * must not claim what it does not sell in India.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';

const { listCompetitors } = await import('../src/tools/listCompetitors.js');
const { featureSearch } = await import('../src/tools/featureSearch.js');

const INDIA_RIVALS = ['vyapar', 'busy', 'marg-erp', 'hisabkitab'];
const entry = (id: string) => listCompetitors({ id }).competitors[0];
const wins = (id: string) => entry(id).whereWeWin.join('\n');

test('India rivals are not described as lacking features their own sites advertise', () => {
  for (const id of INDIA_RIVALS) {
    // All four ship AI capture, bank or import automation of some kind.
    assert.doesNotMatch(wins(id), /manual/i, `${id}: calls the rival manual`);
  }
  assert.doesNotMatch(entry('vyapar').positioningSummary, /manual backup|one phone or PC/i);
  assert.doesNotMatch(wins('hisabkitab'), /practice|Tally/i);
});

test('India entries never claim live bank feeds or a bundled practice suite for HelloBooks', () => {
  for (const id of INDIA_RIVALS) {
    assert.doesNotMatch(wins(id), /bank[- ]feed|live bank|real-time bank/i, id);
    assert.doesNotMatch(wins(id), /practice[- ]management/i, `${id}: HelloCPA is a separate product`);
  }
});

test('India entries do not claim a rival is cheaper than HelloBooks', () => {
  for (const id of INDIA_RIVALS) {
    const c = entry(id);
    const blob = [c.positioningSummary, c.pricingNote, ...c.whereTheyWin].join('\n');
    assert.doesNotMatch(blob, /undercuts|far cheaper|lower price|lowest sticker/i, id);
  }
});

test('published comparison pages are cited', () => {
  for (const id of ['vyapar', 'busy', 'marg-erp']) {
    assert.match(entry(id).comparisonUrl ?? '', /^https:\/\/hellobooks\.ai\/compare\//, id);
  }
});

test('competitor names match at a word start, not inside a word', () => {
  const top = (query: string) => featureSearch({ query, limit: 1 }).results[0];
  assert.notEqual(top('how is payroll handled')?.id, 'hisabkitab');
  assert.notEqual(top('kit inventory')?.id, 'hisabkitab');
  assert.equal(top('hisabkitab')?.id, 'hisabkitab');
  assert.equal(top('marg pharma')?.id, 'marg-erp');
  assert.equal(top('quickbooks alternative')?.id, 'quickbooks');
});

test('consolidated reporting is attributed to Scale, the plan the pricing feed lists it under', () => {
  for (const id of ['vyapar', 'busy', 'marg-erp', 'hisabkitab']) {
    const claim = listCompetitors({ id }).competitors[0].whereWeWin.find((w) => /consolidated P&L/i.test(w)) ?? '';
    assert.match(claim, /Scale plan/, id);
    assert.doesNotMatch(claim, /Business plan/, id);
  }
});
