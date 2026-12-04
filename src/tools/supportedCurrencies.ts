/**
 * `supported_currencies` — which currencies HelloBooks bills and keeps books in.
 *
 * Two distinct things buyers conflate:
 *   - Billing currency: what the card is actually charged. India (INR), Canada
 *     (CAD), Australia (AUD) and the UAE (AED) check out in their own currency;
 *     the US, UK, Singapore and New Zealand check out in USD; every other
 *     supported country is billed in USD (the default list price). Note that
 *     the UK, Singapore and New Zealand keep books in GBP/SGD/NZD but are
 *     billed in USD — so a priced region is not always billed in its own
 *     currency. The truth is `BILLING_CURRENCY_BY_COUNTRY` in data/plans.ts.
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

/** Currency a supported country is actually charged in. Priced regions use the
 *  REGIONS billing currency (USD for GB/SG/NZ, local for IN/CA/AU/AE); every
 *  other supported country is billed in USD at the default list price. */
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
    'India, Canada, Australia and the UAE check out in their own currency; the US, UK, Singapore and New Zealand check out in USD (the UK, Singapore and New Zealand keep books in GBP/SGD/NZD but are billed in USD); every other supported country is billed in USD at the default list price, while its books and reports still run in the local currency.';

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
        ? `${c.name} checks out and keeps books in ${c.currency}.`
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
    note: 'Multi-currency: each supported country’s books run in its own currency. Billing is in the local currency for India, Canada, Australia and the UAE, and in USD everywhere else (including the priced regions UK, Singapore and New Zealand). Confirm current pricing with list_plans.',
  };
}
