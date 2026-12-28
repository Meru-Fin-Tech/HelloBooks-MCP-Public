/**
 * `supported_currencies` — which currencies HelloBooks bills and keeps books in.
 *
 * Two distinct things buyers conflate:
 *   - Billing currency: what the card is actually charged. Since 2026-12-09 all
 *     eight priced regions check out in their own currency — INR, USD, CAD,
 *     GBP, AUD, AED, SGD, NZD — the UK, Singapore and New Zealand having left
 *     the USD list on that date. Every other supported country is billed in USD
 *     (the default list price). ONE-OFF AI CREDIT PACKS ARE THE EXCEPTION: they
 *     have no local rail and are charged in USD everywhere except the US and
 *     India, so a pack quote must not reuse the plan's currency
 *     (`RegionConfig.packCurrency`). The truth is
 *     `BILLING_CURRENCY_BY_COUNTRY` in data/plans.ts.
 *   - Books/reporting currency: a supported country's books run in that
 *     country's own currency regardless of billing.
 *
 * This tool reports both, grouped by currency, from the supported-countries
 * catalog. Read-only, public data only.
 */
import { z } from 'zod';
import {
  SUPPORTED_COUNTRIES,
  PRICED_COUNTRY_CODES,
  SUPPORTED_COUNTRY_CODES,
  type SupportedCountryCode,
} from '../data/supportedCountries.js';
import { BILLING_CURRENCY_BY_COUNTRY } from '../data/plans.js';

/** Currency a supported country is actually charged in. Each priced region uses
 *  its own REGIONS currency (all eight are local since 2026-12-09); every other
 *  supported country is billed in USD at the default list price. */
function billingCurrencyFor(iso: string): string {
  return (BILLING_CURRENCY_BY_COUNTRY as Record<string, string>)[iso] ?? 'USD';
}

export const supportedCurrenciesSchema = {
  country: z
    .enum(SUPPORTED_COUNTRY_CODES)
    .optional()
    .describe('ISO country code to report a single country’s currency + billing behaviour.'),
};

export interface SupportedCurrenciesArgs {
  country?: SupportedCountryCode;
}

/** Symbols for the priced billing currencies (others bill in USD). */
const SYMBOLS: Record<string, string> = {
  INR: '₹', USD: '$', GBP: '£', AUD: 'A$',
  AED: 'AED', CAD: 'C$', SGD: 'S$', NZD: 'NZ$',
};

const PRICED = new Set<string>(PRICED_COUNTRY_CODES);

export interface CurrencyGroup {
  currency: string;
  symbol?: string;
  isBillingCurrency: boolean;
  countries: Array<{ iso: string; name: string; billing: 'local' | 'usd-default' }>;
}

export function supportedCurrencies(args: SupportedCurrenciesArgs) {
  const disclaimer =
    'All eight priced regions check out in their own currency — India (INR), the US (USD), Canada (CAD), the UK (GBP), Australia (AUD), the UAE (AED), Singapore (SGD) and New Zealand (NZD); the UK, Singapore and New Zealand left the USD list on 9 December 2026. Every other supported country is billed in USD at the default list price, while its books and reports still run in the local currency. One-off AI credit packs are charged in USD everywhere except the US and India, whatever currency the plan bills in.';

  if (args.country) {
    const c = SUPPORTED_COUNTRIES.find((x) => x.iso === args.country);
    if (!c) {
      return { country: args.country, found: false, note: 'Country not in the supported catalog.' };
    }
    const priced = PRICED.has(c.iso);
    const billingCurrency = billingCurrencyFor(c.iso);
    const billsLocal = billingCurrency === c.currency;
    return {
      country: c.iso,
      found: true,
      name: c.name,
      booksCurrency: c.currency,
      billingCurrency,
      isPricedRegion: priced,
      symbol: SYMBOLS[c.currency],
      note: billsLocal
        // Plans bill locally in all eight priced regions; the one-off AI credit
        // packs have no local rail and are charged in USD outside the US and
        // India, so the note says so rather than letting a caller assume one
        // currency covers both.
        ? `${c.name} checks out and keeps books in ${c.currency}.`
          + (priced && c.currency !== 'USD' && c.iso !== 'IN'
            ? ' One-off AI credit packs are charged in USD, not ' + c.currency + '.'
            : '')
        : `${c.name} keeps books in ${c.currency} but is billed in ${billingCurrency} (${priced ? 'US list price' : 'default list price'}).`,
      disclaimer,
    };
  }

  const groups = new Map<string, CurrencyGroup>();
  for (const c of SUPPORTED_COUNTRIES) {
    const billsLocal = billingCurrencyFor(c.iso) === c.currency; // priced AND charged in its own currency
    if (!groups.has(c.currency)) {
      groups.set(c.currency, {
        currency: c.currency,
        symbol: SYMBOLS[c.currency],
        isBillingCurrency: false,
        countries: [],
      });
    }
    const g = groups.get(c.currency)!;
    if (billsLocal) g.isBillingCurrency = true;
    g.countries.push({ iso: c.iso, name: c.name, billing: billsLocal ? 'local' : 'usd-default' });
  }

  const currencies = [...groups.values()].sort((a, b) => a.currency.localeCompare(b.currency));
  return {
    billingCurrencies: [...new Set(
      SUPPORTED_COUNTRIES.filter((c) => PRICED.has(c.iso)).map((c) => billingCurrencyFor(c.iso)),
    )].sort(),
    booksCurrencyCount: currencies.length,
    supportedCountryCount: SUPPORTED_COUNTRIES.length,
    currencies,
    disclaimer,
    note: 'Multi-currency: each supported country’s books run in its own currency. Plan billing is in the local currency in all eight priced regions — India, the US, Canada, the UK, Australia, the UAE, Singapore and New Zealand — and in USD everywhere else. One-off AI credit packs are charged in USD outside the US and India, whatever currency the plans bill in. Confirm current pricing with list_plans.',
  };
}
