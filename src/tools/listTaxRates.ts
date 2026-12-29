/**
 * list_tax_rates — public statutory tax-rate lookup.
 *
 * Backs the agents.hellobooks.ai public surface so an MCP-aware AI can
 * answer "what's the GST rate on office supplies in India?" without
 * touching any customer data.
 */

import { z } from 'zod';
import {
  TAX_RATES,
  TAX_RATE_DISCLAIMER,
  TAX_RATES_LAST_REVIEWED,
  DEFAULT_TAX_CODES_SOURCE,
  defaultTaxCodesFor,
  type TaxRate,
} from '../data/taxRates.js';
import type { CountryCode } from '../data/plans.js';

export const listTaxRatesSchema = {
  country: z.enum(['IN', 'US', 'CA', 'GB', 'AU', 'AE', 'SG', 'NZ']).optional()
    .describe('Filter to one jurisdiction. Omit to return every supported country.'),
  taxType: z.enum(['GST', 'IGST', 'CGST-SGST', 'VAT', 'Sales-Tax', 'HST', 'PST', 'QST', 'TDS', 'TCS']).optional()
    .describe('Filter by statutory tax type (GST, VAT, Sales-Tax, HST, PST, QST, etc.).'),
  scheme: z.enum(['standard', 'reduced', 'zero', 'exempt', 'input-taxed', 'composition', 'cess', 'state-summary']).optional()
    .describe('Filter by slab category — standard, reduced, zero, exempt, input-taxed, composition, cess.'),
};

export interface ListTaxRatesArgs {
  country?: CountryCode;
  taxType?: TaxRate['taxType'];
  scheme?: TaxRate['scheme'];
}

export function listTaxRates(args: ListTaxRatesArgs) {
  let results = TAX_RATES.slice();
  if (args.country) results = results.filter((r) => r.country === args.country);
  if (args.taxType) results = results.filter((r) => r.taxType === args.taxType);
  if (args.scheme) results = results.filter((r) => r.scheme === args.scheme);

  // The default tax codes HelloBooks sets up for the country — what a user
  // picks from in the product — narrowed to those that use a rate listed above.
  const listed = new Set(results.map((r) => r.id));
  const defaultTaxCodes = defaultTaxCodesFor(args.country)
    .filter((code) => code.components.some((c) => listed.has(c.rateId)));
  const published = defaultTaxCodesFor(args.country).length > 0;

  return {
    rates: results,
    count: results.length,
    defaultTaxCodes,
    defaultTaxCodesCount: defaultTaxCodes.length,
    // An empty list for other countries must not read as "HelloBooks has none".
    defaultTaxCodesSource: published
      ? DEFAULT_TAX_CODES_SOURCE
      : `The default tax codes for ${args.country} are not published here yet. HelloBooks may still provide them.`,
    lastReviewed: TAX_RATES_LAST_REVIEWED,
    disclaimer: TAX_RATE_DISCLAIMER,
  };
}
