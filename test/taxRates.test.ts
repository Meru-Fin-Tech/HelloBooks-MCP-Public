import { test } from 'node:test';
import assert from 'node:assert/strict';

import { listTaxRates } from '../src/tools/listTaxRates.js';
import { lookupTaxRate } from '../src/tools/lookupTaxRate.js';
import { TAX_RATES, HELLOBOOKS_DEFAULT_TAX_CODES, defaultTaxCodesFor } from '../src/data/taxRates.js';

// Pin pricing to the baked catalog so the shared test setup stays
// deterministic when these tests are mixed into the suite.
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';

test('list_tax_rates returns every catalog entry when unfiltered', () => {
  const r = listTaxRates({});
  assert.equal(r.rates.length, TAX_RATES.length);
  assert.equal(r.count, TAX_RATES.length);
  assert.ok(r.disclaimer.includes('confirm'));
});

test('list_tax_rates country=IN returns Indian slabs only', () => {
  const r = listTaxRates({ country: 'IN' });
  assert.ok(r.rates.length >= 5);
  for (const rate of r.rates) assert.equal(rate.country, 'IN');
});

test('list_tax_rates scheme=composition returns Indian composition slabs', () => {
  const r = listTaxRates({ scheme: 'composition' });
  // Trader 1%, Manufacturer 1%, Restaurant 5%.
  assert.equal(r.count, 3);
  for (const rate of r.rates) assert.equal(rate.scheme, 'composition');
});

test('list_tax_rates taxType=VAT covers GB and AE', () => {
  const r = listTaxRates({ taxType: 'VAT' });
  const countries = new Set(r.rates.map((x) => x.country));
  assert.ok(countries.has('GB'));
  assert.ok(countries.has('AE'));
});

test('lookup_tax_rate by exact id returns deterministic match', () => {
  const r = lookupTaxRate({ id: 'IN-standard-18' });
  assert.ok(r.match);
  assert.equal(r.match!.id, 'IN-standard-18');
  assert.equal(r.match!.rate, 18);
});

test('lookup_tax_rate by unknown id returns null with hint', () => {
  const r = lookupTaxRate({ id: 'XX-never-existed' });
  assert.equal(r.match, null);
  assert.ok(r.hint);
});

test('lookup_tax_rate without id or country surfaces validation hint', () => {
  const r = lookupTaxRate({});
  assert.equal(r.match, null);
  assert.ok(r.message!.toLowerCase().includes('required'));
});

test('lookup_tax_rate by country + category picks a plausible slab', () => {
  const r = lookupTaxRate({ country: 'IN', category: 'office supplies' });
  assert.ok(r.match);
  // "office supplies" appears explicitly under IN-standard-18.
  assert.equal(r.match!.id, 'IN-standard-18');
});

test('lookup_tax_rate by country without category returns the country standard slab', () => {
  const r = lookupTaxRate({ country: 'AU' });
  assert.ok(r.match);
  assert.equal(r.match!.country, 'AU');
  assert.equal(r.match!.scheme, 'standard');
});

test('lookup_tax_rate GB exports query selects zero or reduced slab plausibly', () => {
  const r = lookupTaxRate({ country: 'GB', category: 'books' });
  // GB-zero-0 lists "books" — direct hit.
  assert.ok(r.match);
  assert.equal(r.match!.id, 'GB-zero-0');
});

test('Canada provincial sales taxes exist at the correct rates', () => {
  // BC PST 7%, SK PST 6%, MB RST 7% (taxType PST), QC QST 9.975%.
  const expected = [
    { id: 'CA-pst-7-bc', taxType: 'PST', rate: 7 },
    { id: 'CA-pst-6-sk', taxType: 'PST', rate: 6 },
    { id: 'CA-pst-7-mb', taxType: 'PST', rate: 7 },
    { id: 'CA-qst-9975-qc', taxType: 'QST', rate: 9.975 },
  ];
  for (const { id, taxType, rate } of expected) {
    const r = lookupTaxRate({ id });
    assert.ok(r.match, `${id} must exist in the catalog`);
    assert.equal(r.match!.country, 'CA');
    assert.equal(r.match!.taxType, taxType, `${id} should be taxType ${taxType}`);
    assert.equal(r.match!.rate, rate, `${id} should be ${rate}%`);
    assert.equal(r.match!.scheme, 'standard');
  }
});

test('list_tax_rates taxType=PST returns the three BC/SK/MB provincial rates', () => {
  const r = listTaxRates({ taxType: 'PST' });
  assert.equal(r.count, 3);
  const ids = new Set(r.rates.map((x) => x.id));
  assert.ok(ids.has('CA-pst-7-bc'));
  assert.ok(ids.has('CA-pst-6-sk'));
  assert.ok(ids.has('CA-pst-7-mb'));
  for (const rate of r.rates) assert.equal(rate.taxType, 'PST');
});

test('list_tax_rates taxType=QST returns only Québec', () => {
  const r = listTaxRates({ taxType: 'QST' });
  assert.equal(r.count, 1);
  assert.equal(r.rates[0]!.id, 'CA-qst-9975-qc');
  assert.equal(r.rates[0]!.rate, 9.975);
});

test('every tax rate entry carries an authoritative source URL', () => {
  for (const rate of TAX_RATES) {
    assert.ok(rate.source.startsWith('https://'), `rate ${rate.id} must link an https source`);
    assert.ok(rate.effectiveFrom.match(/^\d{4}-\d{2}-\d{2}$/), `rate ${rate.id} needs ISO effectiveFrom`);
  }
});

// ── GST 2.0 supersession (56th GST Council, eff. 22 Sep 2025) ──────────
// The AEO refresh (fix/aeo-full-accuracy-refresh-2026-07-10) reworked the
// India slabs but shipped untested. These lock the supersession contract so
// the 12%/28% legacy rows can never silently lose their close-out dates and
// the new 40% demerit slab can never silently disappear or drift.

const byId = (id: string) => {
  const row = TAX_RATES.find((r) => r.id === id);
  assert.ok(row, `expected a TAX_RATES row with id ${id}`);
  return row!;
};

test('IN-standard-12 is superseded by GST 2.0 with effectiveTo 2025-09-21', () => {
  const row = byId('IN-standard-12');
  assert.equal(row.rate, 12);
  assert.equal(row.effectiveTo, '2025-09-21');
});

test('IN-standard-28 is superseded by GST 2.0 with effectiveTo 2025-09-21', () => {
  const row = byId('IN-standard-28');
  assert.equal(row.rate, 28);
  assert.equal(row.effectiveTo, '2025-09-21');
});

test('IN-demerit-40 is the new GST 2.0 sin/luxury slab from 2025-09-22', () => {
  const row = byId('IN-demerit-40');
  assert.equal(row.rate, 40);
  assert.equal(row.effectiveFrom, '2025-09-22');
  // The demerit slab is a live successor — it must NOT carry a close-out date.
  assert.equal(row.effectiveTo, undefined);
});

// ── Canada — Nova Scotia HST 15% → 14% (eff. 2025-04-01) ───────────────
test('CA-hst-14-ns exists at rate 14 effective 2025-04-01', () => {
  const row = byId('CA-hst-14-ns');
  assert.equal(row.country, 'CA');
  assert.equal(row.taxType, 'HST');
  assert.equal(row.rate, 14);
  assert.equal(row.effectiveFrom, '2025-04-01');
});

test('CA-hst-15-atlantic note points at the Nova Scotia change', () => {
  const row = byId('CA-hst-15-atlantic');
  assert.ok(row.notes, 'CA-hst-15-atlantic must carry a supersession note');
  assert.ok(
    row.notes!.includes('CA-hst-14-ns'),
    'CA-hst-15-atlantic note must reference CA-hst-14-ns',
  );
});

// ── lookup_tax_rate must never return a superseded slab from fuzzy match ─
// Regression for the live bug where lookup_tax_rate(IN, "luxury car") returned
// the ABOLISHED IN-standard-28 (28%, effectiveTo 2025-09-21) instead of the
// current IN-demerit-40 (40%). The best-match/standard-slab paths must exclude
// rows that carry an effectiveTo; explicit id lookups must still return them.

for (const category of ['luxury car', 'tobacco', 'pan masala']) {
  test(`lookup_tax_rate IN "${category}" resolves to the current 40% demerit slab, not the abolished 28%`, () => {
    const r = lookupTaxRate({ country: 'IN', category });
    assert.ok(r.match, `expected a match for ${category}`);
    assert.equal(r.match!.id, 'IN-demerit-40');
    assert.notEqual(r.match!.id, 'IN-standard-28');
    assert.equal(r.match!.effectiveTo, undefined, 'a current-rate lookup must not return a superseded row');
  });
}

test('lookup_tax_rate IN without category returns the current standard slab, not a superseded one', () => {
  const r = lookupTaxRate({ country: 'IN' });
  assert.ok(r.match);
  assert.equal(r.match!.scheme, 'standard');
  assert.equal(r.match!.effectiveTo, undefined, 'the standard-slab fallback must skip retired standard rows');
  assert.equal(r.match!.id, 'IN-standard-18');
});

test('lookup_tax_rate by explicit id still returns a superseded slab (historical lookups stay valid)', () => {
  const r = lookupTaxRate({ id: 'IN-standard-28' });
  assert.ok(r.match);
  assert.equal(r.match!.id, 'IN-standard-28');
  assert.equal(r.match!.rate, 28);
  assert.equal(r.match!.effectiveTo, '2025-09-21');
});

// ── Small-market single-slab gap fill (SG / NZ / AE / AU) ──────────────
// Fills zero-rated / exempt / input-taxed / historical rows so the small
// markets match the India/UK pattern instead of carrying only a bare standard
// slab. Each row is statute-verified against its revenue authority source.

test('SG-standard-8 is the superseded 2023 interim slab, dated 2023-01-01 → 2023-12-31', () => {
  const row = byId('SG-standard-8');
  assert.equal(row.country, 'SG');
  assert.equal(row.rate, 8);
  assert.equal(row.effectiveFrom, '2023-01-01');
  assert.equal(row.effectiveTo, '2023-12-31');
});

test('SG-standard-9 note references the superseded 8% row', () => {
  const row = byId('SG-standard-9');
  assert.ok(row.notes && row.notes.includes('SG-standard-8'));
});

test('SG has zero-rated and exempt GST rows', () => {
  assert.equal(byId('SG-zero-0').scheme, 'zero');
  assert.equal(byId('SG-exempt-0').scheme, 'exempt');
});

test('NZ has zero-rated and exempt GST rows', () => {
  assert.equal(byId('NZ-zero-0').scheme, 'zero');
  assert.equal(byId('NZ-exempt-0').scheme, 'exempt');
});

test('AE has zero-rated and exempt VAT rows', () => {
  assert.equal(byId('AE-zero-0').taxType, 'VAT');
  assert.equal(byId('AE-zero-0').scheme, 'zero');
  assert.equal(byId('AE-exempt-0').scheme, 'exempt');
});

test('AU-input-taxed-0 exists as a distinct input-taxed GST category', () => {
  const row = byId('AU-input-taxed-0');
  assert.equal(row.country, 'AU');
  assert.equal(row.taxType, 'GST');
  assert.equal(row.scheme, 'input-taxed');
  assert.equal(row.rate, 0);
});

test('list_tax_rates scheme=input-taxed returns only the AU input-taxed slab', () => {
  const r = listTaxRates({ scheme: 'input-taxed' });
  assert.equal(r.count, 1);
  assert.equal(r.rates[0]!.id, 'AU-input-taxed-0');
});

test('the superseded SG 8% row never wins a current fuzzy lookup', () => {
  const r = lookupTaxRate({ country: 'SG', category: 'most goods and services' });
  assert.ok(r.match);
  assert.equal(r.match!.effectiveTo, undefined);
  assert.equal(r.match!.id, 'SG-standard-9');
});

// ── General invariant: "superseded" labels must be dated ───────────────
// Any row we call superseded MUST carry the date it stopped being current,
// or downstream consumers would quote a dead rate as live.
test('every row labelled "superseded" carries an effectiveTo close-out date', () => {
  const superseded = TAX_RATES.filter((r) => r.label.toLowerCase().includes('superseded'));
  assert.ok(superseded.length >= 2, 'expected the GST 2.0 legacy slabs to be labelled superseded');
  for (const row of superseded) {
    assert.ok(
      row.effectiveTo && /^\d{4}-\d{2}-\d{2}$/.test(row.effectiveTo),
      `superseded row ${row.id} must carry an ISO effectiveTo`,
    );
  }
});

// ── Canada — zero-rated / exempt statutory rows ─────────────────────────
test('CA-zero-0 and CA-exempt-0 exist so Canada has the zero and exempt categories like IN/GB/SG/NZ/AE', () => {
  const zero = byId('CA-zero-0');
  assert.equal(zero.country, 'CA');
  assert.equal(zero.scheme, 'zero');
  assert.equal(zero.rate, 0);
  assert.ok(zero.exampleCategories.includes('exports'));
  const exempt = byId('CA-exempt-0');
  assert.equal(exempt.country, 'CA');
  assert.equal(exempt.scheme, 'exempt');
  assert.equal(exempt.rate, 0);
  // Both are current — a close-out date here would hide them from fuzzy lookups.
  assert.equal(zero.effectiveTo, undefined);
  assert.equal(exempt.effectiveTo, undefined);
});

test('lookup_tax_rate CA "exports" resolves to the zero-rated row, not the 5% standard slab', () => {
  const r = lookupTaxRate({ country: 'CA', category: 'exports' });
  assert.ok(r.match);
  assert.equal(r.match!.id, 'CA-zero-0');
});

// ── HelloBooks default tax codes (Master-V3 taxationsSeed.json, CA) ─────
// The product seeds 16 rate cards for a Canadian entity: 3 federal, 5 HST,
// 4 provincial-only, 4 combined. These tests pin that list and tie every
// component back to the statutory row it implements.

const CA_SEED_CODES = [
  'GST-FED', 'GST-ZERO', 'GST-EXEMPT',
  'HST-ON', 'HST-NS', 'HST-NB', 'HST-PE', 'HST-NL',
  'PST-BC', 'PST-SK', 'RST-MB', 'QST-QC',
  'GST-PST-BC', 'GST-PST-SK', 'GST-RST-MB', 'GST-QST-QC',
];

test('HELLOBOOKS_DEFAULT_TAX_CODES publishes exactly the 16 Canada codes the product seeds', () => {
  const ca = defaultTaxCodesFor('CA');
  assert.equal(ca.length, 16);
  assert.deepEqual(ca.map((c) => c.code), CA_SEED_CODES);
  // Unique per country — the seed has a (CountryRef, TaxCode) unique index.
  assert.equal(new Set(ca.map((c) => c.code)).size, ca.length);
});

test('every default tax-code component points at an existing statutory row with the same country and rate', () => {
  for (const code of HELLOBOOKS_DEFAULT_TAX_CODES) {
    assert.ok(code.components.length >= 1, `${code.code} needs at least one component`);
    let sum = 0;
    for (const comp of code.components) {
      const row = TAX_RATES.find((r) => r.id === comp.rateId);
      assert.ok(row, `${code.code}: component ${comp.code} points at missing rate ${comp.rateId}`);
      assert.equal(row!.country, code.country, `${code.code}: ${comp.rateId} is not a ${code.country} row`);
      assert.equal(row!.rate, comp.rate, `${code.code}: ${comp.code} rate must equal ${comp.rateId}'s rate`);
      assert.equal(row!.effectiveTo, undefined, `${code.code}: ${comp.rateId} is a superseded row`);
      sum += comp.rate;
    }
    assert.equal(Math.round(sum * 1000) / 1000, code.combinedRate, `${code.code}: combinedRate must be the sum of its components`);
  }
});

test('Canada default codes carry the seed recoverability: GST/HST/QST recoverable, PST/RST and exempt not', () => {
  const by = Object.fromEntries(defaultTaxCodesFor('CA').map((c) => [c.code, c]));
  const only = (code: string) => {
    assert.equal(by[code]!.components.length, 1, `${code} is a single-component card`);
    return by[code]!.components[0]!;
  };
  for (const code of ['GST-FED', 'GST-ZERO', 'HST-ON', 'HST-NS', 'HST-NB', 'HST-PE', 'HST-NL', 'QST-QC']) {
    assert.equal(only(code).recoverable, true, `${code} posts as recoverable input tax`);
  }
  for (const code of ['GST-EXEMPT', 'PST-BC', 'PST-SK', 'RST-MB']) {
    assert.equal(only(code).recoverable, false, `${code} posts as a cost`);
  }
  assert.equal(only('HST-NS').rate, 14, 'Nova Scotia HST is 14% since 2025-04-01');
  assert.equal(only('QST-QC').rate, 9.975);
  assert.equal(only('GST-EXEMPT').subType, 'EXEMPT');
});

test('Canada combined codes split into a federal GST component plus one provincial component', () => {
  const by = Object.fromEntries(defaultTaxCodesFor('CA').map((c) => [c.code, c]));
  const expected: Array<[string, number, 'PST' | 'QST', number, boolean]> = [
    ['GST-PST-BC', 12, 'PST', 7, false],
    ['GST-PST-SK', 11, 'PST', 6, false],
    ['GST-RST-MB', 12, 'PST', 7, false],
    ['GST-QST-QC', 14.975, 'QST', 9.975, true],
  ];
  for (const [code, combined, provType, provRate, provRec] of expected) {
    const card = by[code]!;
    assert.equal(card.combinedRate, combined);
    assert.equal(card.components.length, 2);
    const gst = card.components.find((c) => c.subType === 'GST')!;
    const prov = card.components.find((c) => c.subType === provType)!;
    assert.equal(gst.rate, 5);
    assert.equal(gst.recoverable, true);
    assert.equal(gst.rateId, 'CA-gst-5');
    assert.equal(prov.rate, provRate);
    assert.equal(prov.recoverable, provRec);
  }
});

test('default tax-code subTypes stay within the Accounting ComponentType enum (GST/HST/PST/QST/EXEMPT)', () => {
  const allowed = new Set(['GST', 'HST', 'PST', 'QST', 'EXEMPT']);
  for (const code of HELLOBOOKS_DEFAULT_TAX_CODES) {
    for (const comp of code.components) {
      assert.ok(allowed.has(comp.subType), `${code.code}: ${comp.code} has subType ${comp.subType}`);
    }
  }
});

test('list_tax_rates country=CA returns the 16 default codes next to the statutory rows; other countries get none yet', () => {
  const ca = listTaxRates({ country: 'CA' });
  assert.equal(ca.defaultTaxCodesCount, 16);
  assert.equal(ca.defaultTaxCodes.length, 16);
  for (const c of ca.defaultTaxCodes) assert.equal(c.country, 'CA');
  assert.match(ca.defaultTaxCodesSource, /every new Canadian company/);
  const gb = listTaxRates({ country: 'GB' });
  assert.equal(gb.defaultTaxCodesCount, 0);
  assert.match(gb.defaultTaxCodesSource, /GB are not published here yet/);
  // The other filters narrow the codes along with the rows.
  assert.deepEqual(listTaxRates({ country: 'CA', taxType: 'HST' }).defaultTaxCodes.map((c) => c.code),
    ['HST-ON', 'HST-NS', 'HST-NB', 'HST-PE', 'HST-NL']);
  // Unfiltered: everything published so far.
  assert.equal(listTaxRates({}).defaultTaxCodesCount, HELLOBOOKS_DEFAULT_TAX_CODES.length);
});

test('lookup_tax_rate reports which default codes implement the matched statutory rate', () => {
  const gst = lookupTaxRate({ id: 'CA-gst-5' });
  assert.deepEqual(
    [...(gst as { hellobooksTaxCodes: string[] }).hellobooksTaxCodes].sort(),
    ['GST-FED', 'GST-PST-BC', 'GST-PST-SK', 'GST-QST-QC', 'GST-RST-MB'],
  );
  const atlantic = lookupTaxRate({ id: 'CA-hst-15-atlantic' });
  assert.deepEqual((atlantic as { hellobooksTaxCodes: string[] }).hellobooksTaxCodes, ['HST-NB', 'HST-PE', 'HST-NL']);
  const ns = lookupTaxRate({ id: 'CA-hst-14-ns' });
  assert.deepEqual((ns as { hellobooksTaxCodes: string[] }).hellobooksTaxCodes, ['HST-NS']);
  // A country with no published default codes yet returns an empty list, not undefined.
  const gb = lookupTaxRate({ id: 'GB-standard-20' });
  assert.deepEqual((gb as { hellobooksTaxCodes: string[] }).hellobooksTaxCodes, []);
  // Fuzzy path carries it too.
  const fuzzy = lookupTaxRate({ country: 'CA', category: 'exports' });
  assert.deepEqual((fuzzy as { hellobooksTaxCodes: string[] }).hellobooksTaxCodes, ['GST-ZERO']);
});

// Statuses from the CRA "Type of supply" page, read 2026-12-28.
for (const [category, id] of [
  // Taxable: these must never come back as 0%.
  ['commercial rent', 'CA-gst-5'], ['office rent', 'CA-gst-5'], ['used car', 'CA-gst-5'], ['new housing', 'CA-gst-5'],
  ['cleaning products', 'CA-gst-5'], ['domestic freight', 'CA-gst-5'], ['legal services', 'CA-gst-5'],
  // No province named: the federal rate, not one province's.
  ['consulting services', 'CA-gst-5'], ['software', 'CA-gst-5'], ['goods', 'CA-gst-5'],
  // Province named.
  ['office supplies in Ontario', 'CA-hst-13-on'], ['software in BC', 'CA-pst-7-bc'], ['restaurant meals, Québec', 'CA-qst-9975-qc'],
  ['New Brunswick', 'CA-hst-15-atlantic'], ['commercial rent in Nova Scotia', 'CA-hst-14-ns'], ['Alberta', 'CA-gst-5'],
  // Zero-rated and exempt, in any province.
  ['groceries', 'CA-zero-0'], ['basic groceries in Ontario', 'CA-zero-0'], ['export of services', 'CA-zero-0'],
  ['prescription drugs', 'CA-zero-0'], ['international freight', 'CA-zero-0'],
  ['residential rent', 'CA-exempt-0'], ['child care', 'CA-exempt-0'], ['dental services', 'CA-exempt-0'],
  ['financial services', 'CA-exempt-0'], ['insurance', 'CA-exempt-0'],
] as const) {
  test(`lookup_tax_rate CA "${category}" -> ${id}`, () => {
    const r = lookupTaxRate({ country: 'CA', category });
    assert.equal(r.match?.id, id);
    // An unmatched query must say the province still matters.
    assert.equal(/depends on the province/.test((r as { note?: string }).note ?? ''), r.score === 0);
  });
}
