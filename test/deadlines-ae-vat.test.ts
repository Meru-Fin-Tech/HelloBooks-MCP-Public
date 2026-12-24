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
const { nextDeadlines } = await import('../src/tools/nextDeadlines.js');
const { pageContainsDueDayNearForm } = await import('../scripts/check-deadline-drift.js');

test('compliance_deadlines UAE returns VAT 201 quarterly + monthly, due day 28', () => {
  const r = complianceDeadlines({ country: 'AE' });
  const byId = new Map(r.deadlines.map((d) => [d.id, d]));

  const q = byId.get('ae-vat-201');
  assert.ok(q, 'quarterly VAT 201 must be present');
  assert.equal(q.frequency, 'quarterly');
  assert.equal(q.dueDay, 28);
  assert.match(q.form, /VAT 201/);
  assert.match(q.authority, /FTA|Federal Tax Authority/);
  // The short /vat/vat.returns.aspx path redirects to the FTA homepage.
  assert.match(q.source, /tax\.gov\.ae\/.*filing\.vat\.returns/);
  // Honesty: FTA-assigned periods are often not calendar quarters.
  assert.match(q.applicabilityNote ?? '', /staggered.*registration certificate/i);

  const m = byId.get('ae-vat-201-monthly');
  assert.ok(m, 'monthly VAT 201 must be present');
  assert.equal(m.frequency, 'monthly');
  assert.equal(m.dueDay, 28);
  assert.match(m.applicabilityNote ?? '', /150 million/);
  assert.equal(m.source, q.source);
});

test('feature_search surfaces the UAE VAT 201 deadline', () => {
  const r = featureSearch({ query: 'UAE VAT 201 return due date', limit: 20 });
  assert.ok(
    r.results.some((h) => h.source === 'deadline' && /VAT 201.*\(AE\)/.test(h.label)),
    'expected a UAE VAT 201 deadline hit',
  );
});

test('next_deadlines dates only the monthly UAE filing, and its note carries the rollover rule', () => {
  // 28 Feb 2027 is a Sunday, so the row must tell the caller the date rolls.
  const r = nextDeadlines({ country: 'AE', asOf: '2027-02-01' });
  const m = r.deadlines.find((d) => d.id === 'ae-vat-201-monthly');
  assert.equal(m?.nextDue, '2027-02-28');
  assert.match(m?.applicabilityNote ?? '', /next business day/);

  // Quarter-ends are FTA-assigned, so no concrete date may be invented.
  const q = r.deadlines.find((d) => d.id === 'ae-vat-201');
  assert.equal(q?.nextDue, null);
  assert.equal(q?.scheduleVaries, true);
});

test('drift check matches the form name without our trailing qualifier', () => {
  const page = 'You must file your VAT return within 28 days from the end of your tax period.';
  assert.ok(pageContainsDueDayNearForm(page, 'VAT Return (VAT 201, monthly filer)', 28));
  assert.ok(!pageContainsDueDayNearForm(page, 'VAT Return (VAT 201, monthly filer)', 20));
  assert.ok(!pageContainsDueDayNearForm(page, 'GST Return (monthly filer)', 28));
});
