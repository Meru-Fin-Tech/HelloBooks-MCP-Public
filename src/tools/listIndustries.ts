import { z } from 'zod';
import {
  INDUSTRY_BOOKKEEPING,
  INDUSTRY_BOOKKEEPING_META,
} from '../data/industryBookkeeping.js';
import type { CountryCode } from '../data/plans.js';
import { availableInCountry } from './industryBookkeeping.js';

/**
 * `list_industries` — thin discovery lister over the 103-industry snapshot.
 * Filter by sector, country, or a free-text query. Companion to
 * `industry_bookkeeping_faq`.
 */

export const listIndustriesSchema = {
  sector: z
    .string()
    .min(2)
    .max(60)
    .optional()
    .describe('Filter by sector name substring, e.g. "Retail", "Food", "Healthcare". Case-insensitive.'),
  country: z
    .enum(['IN', 'US', 'CA', 'GB', 'AU', 'AE', 'SG', 'NZ'])
    .optional()
    .describe('Only industries offered in this country (ALL-country industries always match).'),
  query: z
    .string()
    .min(2)
    .max(120)
    .optional()
    .describe('Free-text substring over industry name, sector, id and specialized accounts.'),
};

export interface ListIndustriesArgs {
  sector?: string;
  country?: CountryCode;
  query?: string;
}

const DISCLAIMER =
  'Industry bookkeeping guidance generated from the HelloBooks industry catalog; ' +
  'tax/compliance notes are planning hints — confirm current rules with your ' +
  'accountant and the authority source.';

export function listIndustries(args: ListIndustriesArgs) {
  const { sector, country, query } = args;
  const sectorNeedle = sector?.toLowerCase().trim();
  const queryNeedle = query?.toLowerCase().trim();

  const industries = INDUSTRY_BOOKKEEPING.filter((b) => {
    if (sectorNeedle && !b.sector.toLowerCase().includes(sectorNeedle)) return false;
    if (country && !availableInCountry(b, country)) return false;
    if (queryNeedle) {
      const haystack = `${b.id} ${b.name} ${b.sector} ${b.specializedAccounts.join(' ')}`.toLowerCase();
      if (!haystack.includes(queryNeedle)) return false;
    }
    return true;
  }).map((b) => ({
    id: b.id,
    name: b.name,
    sector: b.sector,
    countries: b.countries,
  }));

  return {
    count: industries.length,
    industries,
    snapshot: {
      lastGenerated: INDUSTRY_BOOKKEEPING_META.lastGenerated,
      industryCount: INDUSTRY_BOOKKEEPING_META.count,
    },
    disclaimer: DISCLAIMER,
  };
}
