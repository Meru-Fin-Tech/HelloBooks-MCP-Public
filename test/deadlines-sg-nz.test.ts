/**
 * Singapore GST F5 + New Zealand GST101A deadlines (gap-audit #35 / #38).
 *
 * compliance_deadlines previously covered only IN/US/AU/GB/CA — SG and NZ were
 * valid filter values with zero entries. These tests pin the new entries and
 * their statutory specifics (SG: one-month-after-period quarterly cycle; NZ:
 * 28th-of-next-month with the 7 May / 15 January exceptions).
 */

import test from 'node:test';
import assert from 'node:assert/strict';

process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';

const { complianceDeadlines } = await import('../src/tools/complianceDeadlines.js');
const { featureSearch } = await import('../src/tools/featureSearch.js');
const { nextDeadlines } = await import('../src/tools/nextDeadlines.js');
const { getDocument } = await import('../src/lib/documents/index.js');
const { buildVoicePack } = await import('../src/voiceKnowledge.js');

test('compliance_deadlines Singapore returns GST F5 (quarterly) and F8 (final)', () => {
  const r = complianceDeadlines({ country: 'SG' });
  const byId = new Map(r.deadlines.map((d) => [d.id, d]));
  const f5 = byId.get('sg-gst-f5');
  assert.ok(f5, 'GST F5 must be present');
  assert.equal(f5.form, 'GST F5');
  assert.equal(f5.frequency, 'quarterly');
  // Standard quarterly cycle due dates (one month after Mar/Jun/Sep/Dec).
  assert.deepEqual(f5.annualDates, ['Apr 30', 'Jul 31', 'Oct 31', 'Jan 31']);
  assert.match(f5.applicabilityNote ?? '', /one month after/i);
  assert.match(f5.source, /iras\.gov\.sg/);
  assert.ok(byId.get('sg-gst-f8'), 'final-return GST F8 must be present');
});

test('compliance_deadlines New Zealand GST101A carries the 7 May / 15 Jan exceptions', () => {
  const r = complianceDeadlines({ country: 'NZ' });
  const nz = r.deadlines.find((d) => d.id === 'nz-gst-101a');
  assert.ok(nz, 'GST101A must be present');
  assert.equal(nz.form, 'GST101A');
  assert.equal(nz.frequency, 'two-monthly');
  assert.equal(nz.dueDay, 28);
  // The two statutory exceptions must be spelled out, not hidden.
  assert.match(nz.applicabilityNote ?? '', /7 May/);
  assert.match(nz.applicabilityNote ?? '', /15 January/);
  assert.match(nz.source, /ird\.govt\.nz/);
});

test('compliance_deadlines frequency=two-monthly filter catches the NZ GST return', () => {
  const r = complianceDeadlines({ frequency: 'two-monthly' });
  assert.ok(r.deadlines.length > 0);
  for (const d of r.deadlines) assert.equal(d.frequency, 'two-monthly');
  assert.ok(r.deadlines.some((d) => d.id === 'nz-gst-101a'));
});

test('feature_search surfaces the SG and NZ GST deadlines', () => {
  const sg = featureSearch({ query: 'Singapore GST F5 due date', limit: 20 });
  assert.ok(
    sg.results.some((h) => h.source === 'deadline' && /GST F5|SG/i.test(`${h.label} ${h.context ?? ''}`)),
    'expected a Singapore GST F5 deadline hit',
  );
  const nz = featureSearch({ query: 'New Zealand GST101A return', limit: 20 });
  assert.ok(
    nz.results.some((h) => h.source === 'deadline' && /GST101A|NZ/i.test(`${h.label} ${h.context ?? ''}`)),
    'expected a New Zealand GST101A deadline hit',
  );
});

test('every surface that states the NZ due day also states both exceptions', () => {
  const hit = featureSearch({ query: 'GST101A', limit: 20 }).results.find((h) => h.id === 'NZ:nz-gst-101a');
  const surfaces: Record<string, string | undefined> = {
    voice: buildVoicePack('NZ').compliance?.deadlines.find((l) => l.startsWith('GST101A')),
    search: hit?.description,
    // Only the "Due" line: the applicability note repeats the exceptions anyway.
    document: getDocument('deadline:NZ:nz-gst-101a')?.text.split('\n').find((l) => l.startsWith('Due day')),
  };
  for (const [name, text] of Object.entries(surfaces)) {
    assert.ok(text, `${name} must carry the NZ deadline`);
    assert.match(text, /28/, name);
    assert.match(text, /7 May/, name);
    assert.match(text, /15 January/, name);
  }
});

test('next_deadlines dates SG GST F5 but never guesses an NZ two-monthly date', () => {
  const sg = nextDeadlines({ country: 'SG', asOf: '2026-12-24' });
  assert.equal(sg.deadlines.find((d) => d.id === 'sg-gst-f5')?.nextDue, '2027-01-31');
  const nz = nextDeadlines({ country: 'NZ', asOf: '2026-12-24' }).deadlines[0];
  assert.equal(nz.nextDue, null);
  assert.equal(nz.scheduleVaries, true);
});

test('naming a country ranks that country\'s return first', () => {
  const top = (query: string) => featureSearch({ query, limit: 5 }).results[0]?.id;
  assert.equal(top('when is my New Zealand GST return due?'), 'NZ:nz-gst-101a');
  assert.equal(top('when is my Singapore GST return due?'), 'SG:sg-gst-f5');
  assert.match(top('when is GST return due in India') ?? '', /^IN:/);
  assert.match(top('Canada GST return due') ?? '', /^CA:/);
});

test('naming a country does not float deadlines for unrelated queries', () => {
  for (const query of ['my bank feeds Singapore', 'bank feeds New Zealand']) {
    assert.notEqual(featureSearch({ query, limit: 5 }).results[0]?.source, 'deadline', query);
  }
});
