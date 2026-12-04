import { test } from 'node:test';
import assert from 'node:assert/strict';

import { supportedCurrencies } from '../src/tools/supportedCurrencies.js';

test('no-args lists billing currencies and currency groups', () => {
  const r = supportedCurrencies({}) as Extract<ReturnType<typeof supportedCurrencies>, { currencies: unknown }>;
  assert.ok(Array.isArray(r.billingCurrencies));
  // Only five currencies are actually CHARGED: India (INR), Canada (CAD),
  // Australia (AUD), the UAE (AED), and USD (US, UK, Singapore, New Zealand).
  // GBP/SGD/NZD are books currencies but billing is USD — not billing currencies.
  assert.deepEqual(
    [...r.billingCurrencies].sort(),
    ['AED', 'AUD', 'CAD', 'INR', 'USD'].sort(),
  );
  assert.ok(r.currencies.length > 0);
  // EUR appears (several supported hubs) but is NOT a billing currency.
  const eur = r.currencies.find((c) => c.currency === 'EUR');
  if (eur) assert.equal(eur.isBillingCurrency, false);
  // GBP appears (UK books currency) but is NOT a billing currency — UK bills USD.
  const gbp = r.currencies.find((c) => c.currency === 'GBP');
  if (gbp) assert.equal(gbp.isBillingCurrency, false);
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

test('a priced region billed in USD reports USD billing with local books (GB)', () => {
  const r = supportedCurrencies({ country: 'GB' }) as Extract<ReturnType<typeof supportedCurrencies>, { isPricedRegion: boolean }>;
  assert.equal(r.found, true);
  assert.equal(r.booksCurrency, 'GBP');
  assert.equal(r.billingCurrency, 'USD');
  assert.equal(r.isPricedRegion, true);
  assert.match(r.note ?? '', /billed in USD/);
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
