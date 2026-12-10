import { test } from 'node:test';
import assert from 'node:assert/strict';

import { supportedCurrencies } from '../src/tools/supportedCurrencies.js';

test('no-args lists billing currencies and currency groups', () => {
  const r = supportedCurrencies({}) as Extract<ReturnType<typeof supportedCurrencies>, { currencies: unknown }>;
  assert.ok(Array.isArray(r.billingCurrencies));
  // All eight priced regions are charged in their own currency since
  // 2026-12-09, when the UK, Singapore and New Zealand left the USD list, so
  // every one of those eight currencies is a billing currency. Nothing else is.
  assert.deepEqual(
    [...r.billingCurrencies].sort(),
    ['AED', 'AUD', 'CAD', 'GBP', 'INR', 'NZD', 'SGD', 'USD'].sort(),
  );
  assert.ok(r.currencies.length > 0);
  // EUR appears (several supported hubs) but is NOT a billing currency: no
  // euro market has a price table, so a euro figure would be invented.
  const eur = r.currencies.find((c) => c.currency === 'EUR');
  if (eur) assert.equal(eur.isBillingCurrency, false);
  // GBP now IS one — the regression to catch is it silently reverting.
  const gbp = r.currencies.find((c) => c.currency === 'GBP');
  if (gbp) assert.equal(gbp.isBillingCurrency, true);
});

test('a priced country billed in its own currency reports it (IN -> INR, CA -> CAD)', () => {
  const inr = supportedCurrencies({ country: 'IN' }) as Extract<ReturnType<typeof supportedCurrencies>, { isPricedRegion: boolean }>;
  assert.equal(inr.found, true);
  assert.equal(inr.booksCurrency, 'INR');
  assert.equal(inr.billingCurrency, 'INR');
  assert.equal(inr.isPricedRegion, true);

  const cad = supportedCurrencies({ country: 'CA' }) as Extract<ReturnType<typeof supportedCurrencies>, { isPricedRegion: boolean }>;
  assert.equal(cad.booksCurrency, 'CAD');
  assert.equal(cad.billingCurrency, 'CAD');
  assert.equal(cad.isPricedRegion, true);
});

test('GB, SG and NZ bill in their own currency since 2026-12-09, packs aside', () => {
  for (const [country, currency] of [['GB', 'GBP'], ['SG', 'SGD'], ['NZ', 'NZD']] as const) {
    const r = supportedCurrencies({ country }) as Extract<ReturnType<typeof supportedCurrencies>, { isPricedRegion: boolean }>;
    assert.equal(r.found, true);
    assert.equal(r.booksCurrency, currency);
    // Was USD until the marketing site moved these three off the USD list.
    assert.equal(r.billingCurrency, currency, `${country}: plans are charged in ${currency}`);
    assert.equal(r.isPricedRegion, true);
    assert.doesNotMatch(r.note ?? '', /but is billed in/,
      `${country}: the note must no longer say books and billing differ`);
    // The one thing that IS still charged in dollars here.
    assert.match(r.note ?? '', /credit packs are charged in USD/);
  }
});

test('a supported-but-not-priced country keeps local books, bills USD', () => {
  const r = supportedCurrencies({ country: 'HK' }) as Extract<ReturnType<typeof supportedCurrencies>, { isPricedRegion: boolean }>;
  assert.equal(r.found, true);
  assert.equal(r.booksCurrency, 'HKD');
  assert.equal(r.billingCurrency, 'USD');
  assert.equal(r.isPricedRegion, false);
});

test('every currency group tags each country local vs usd-default', () => {
  const r = supportedCurrencies({}) as Extract<ReturnType<typeof supportedCurrencies>, { currencies: unknown }>;
  for (const g of r.currencies) {
    for (const c of g.countries) {
      assert.ok(['local', 'usd-default'].includes(c.billing));
    }
  }
});
