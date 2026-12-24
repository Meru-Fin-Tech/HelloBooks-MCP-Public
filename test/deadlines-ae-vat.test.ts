/**
 * UAE FTA VAT 201 deadlines (gap-audit #38 remainder).
 *
 * compliance_deadlines had SG/NZ (PR #143) but still no UAE entries, though AE
 * is a priced market and a valid filter value. These tests pin the VAT 201
 * quarterly + monthly entries and the 28th-day rule / FTA-assigned-period honesty.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';

const { complianceDeadlines } = await import('../src/tools/complianceDeadlines.js');
const { featureSearch } = await import('../src/tools/featureSearch.js');

test('compliance_deadlines UAE returns VAT 201 quarterly + monthly, due day 28', () => {
  const r = complianceDeadlines({ country: 'AE' });
  const byId = new Map(r.deadlines.map((d) => [d.id, d]));

  const q = byId.get('ae-vat-201');
  assert.ok(q, 'quarterly VAT 201 must be present');
  assert.equal(q.frequency, 'quarterly');
  assert.equal(q.dueDay, 28);
  assert.match(q.form, /VAT 201/);
  assert.match(q.authority, /FTA|Federal Tax Authority/);
  assert.match(q.source, /tax\.gov\.ae/);
  // Honesty: FTA-assigned periods are often not calendar quarters.
  assert.match(q.applicabilityNote ?? '', /registration certificate|EmaraTax|staggered/i);

  const m = byId.get('ae-vat-201-monthly');
  assert.ok(m, 'monthly VAT 201 must be present');
  assert.equal(m.frequency, 'monthly');
  assert.equal(m.dueDay, 28);
  assert.match(m.applicabilityNote ?? '', /150 million/);
});

test('feature_search surfaces the UAE VAT 201 deadline', () => {
  const r = featureSearch({ query: 'UAE VAT 201 return due date', limit: 20 });
  assert.ok(
    r.results.some((h) => h.source === 'deadline' && /VAT 201|AE/i.test(`${h.label} ${h.context ?? ''}`)),
    'expected a UAE VAT 201 deadline hit',
  );
});
