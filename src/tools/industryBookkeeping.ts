import { z } from 'zod';
import {
  INDUSTRY_BOOKKEEPING,
  INDUSTRY_BOOKKEEPING_META,
  type IndustryBookkeeping,
} from '../data/industryBookkeeping.js';
import { COMPLIANCE_DEADLINES } from '../data/complianceDeadlines.js';
import type { CountryCode } from '../data/plans.js';
import { CONFIDENT_SCORE, industriesNamed, matchIndustries } from '../lib/industryMatch.js';

/**
 * `industry_bookkeeping_faq` — "how do I keep the books for a <industry>?"
 *
 * Deterministic lookup over the 103-industry snapshot generated from the
 * Accounting-V3 catalog (see src/data/industryBookkeeping.ts). Read-only,
 * public product knowledge — no tenant data. The section prose is machine-
 * generated and pre-SME, so every response carries the YMYL disclaimer.
 */

export const SECTION_KEYS = [
  'chartOfAccounts',
  'revenueRecognition',
  'costingAndInventory',
  'taxAndCompliance',
  'reportsAndKpis',
  'commonMistakes',
  'gettingStarted',
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const industryBookkeepingSchema = {
  industry: z
    .string()
    .min(2)
    .max(60)
    .optional()
    .describe(
      'Industry id (e.g. "RET.JEWEL") or a name substring (e.g. "restaurant", "saas"). Case-insensitive.',
    ),
  query: z
    .string()
    .min(2)
    .max(200)
    .optional()
    .describe(
      'Free-text business description when the industry is unknown, e.g. "I run a cloud kitchen on Swiggy". Best-match is returned with alternatives.',
    ),
  country: z
    .enum(['IN', 'US', 'CA', 'GB', 'AU', 'AE', 'SG', 'NZ'])
    .optional()
    .describe('Optional country. Adds a statutory-deadlines pointer and says whether the industry template is offered there.'),
  section: z
    .enum(SECTION_KEYS)
    .optional()
    .describe('Return just one section instead of all seven.'),
};

export interface IndustryBookkeepingArgs {
  industry?: string;
  query?: string;
  country?: CountryCode;
  section?: SectionKey;
}

const DISCLAIMER =
  'Industry bookkeeping guidance generated from the HelloBooks industry catalog; ' +
  'tax/compliance notes are planning hints — confirm current rules with your ' +
  'accountant and the authority source.';

/** ISO country code → the raw token the catalog stores. */
const COUNTRY_TOKEN: Record<CountryCode, string> = {
  IN: 'IN',
  US: 'US',
  CA: 'CA',
  GB: 'UK',
  AU: 'AU',
  AE: 'UAE',
  SG: 'SG',
  NZ: 'NZ',
};

interface IndustrySummary {
  id: string;
  name: string;
  sector: string;
}

function summarize(b: IndustryBookkeeping): IndustrySummary {
  return { id: b.id, name: b.name, sector: b.sector };
}

/** True when the industry is offered in the given ISO country. */
export function availableInCountry(b: IndustryBookkeeping, country: CountryCode): boolean {
  if (b.countries === 'ALL') return true;
  return b.countries.includes(COUNTRY_TOKEN[country]);
}

/** Dice bigram similarity — for "did you mean" suggestions on a no-match. */
function bigrams(s: string): Set<string> {
  const clean = s.toLowerCase().replaceAll(/[^a-z0-9]/g, '');
  const out = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) out.add(clean.slice(i, i + 2));
  return out;
}
function diceSimilarity(a: string, b: string): number {
  const A = bigrams(a);
  const B = bigrams(b);
  if (A.size === 0 || B.size === 0) return 0;
  let overlap = 0;
  for (const g of A) if (B.has(g)) overlap++;
  return (2 * overlap) / (A.size + B.size);
}

function closestNames(needle: string, limit = 5): IndustrySummary[] {
  const scored = INDUSTRY_BOOKKEEPING.map((b, i) => ({
    b,
    i,
    sim: Math.max(diceSimilarity(needle, b.id), diceSimilarity(needle, b.name), diceSimilarity(needle, b.sector)),
  }))
    .filter((x) => x.sim > 0)
    .sort((x, y) => (y.sim - x.sim) || (x.i - y.i))
    .slice(0, limit);
  return scored.map((x) => summarize(x.b));
}

function pickSection(
  b: IndustryBookkeeping,
  section: SectionKey | undefined,
): IndustryBookkeeping['sections'] | Partial<IndustryBookkeeping['sections']> {
  if (!section) return b.sections;
  return { [section]: b.sections[section] } as Partial<IndustryBookkeeping['sections']>;
}

/** Build the per-industry payload, honouring an optional single-section filter. */
function renderIndustry(
  b: IndustryBookkeeping,
  section: SectionKey | undefined,
  country: CountryCode | undefined,
) {
  return {
    id: b.id,
    name: b.name,
    sector: b.sector,
    costingMethod: b.costingMethod,
    inventoryMode: b.inventoryMode,
    revRecognition: b.revRecognition,
    countries: b.countries,
    ...(country ? { offeredInCountry: availableInCountry(b, country) } : {}),
    specializedAccounts: b.specializedAccounts,
    mandatoryAccounts: b.mandatoryAccounts,
    kpis: b.kpis,
    shortAnswer: b.shortAnswer,
    sections: pickSection(b, section),
  };
}

const RELATED_TOOLS = ['compliance_deadlines', 'how_ai_assistant_helps', 'list_plans'] as const;

function countryPointer(country: CountryCode): string {
  if (!COMPLIANCE_DEADLINES.some((d) => d.country === country)) {
    return (
      `Statutory due dates for ${country} are not in the compliance_deadlines catalog yet; ` +
      'confirm them with the local tax authority.'
    );
  }
  return (
    `For ${country} statutory due dates behind the Tax & compliance note, call ` +
    `compliance_deadlines or next_deadlines with country="${country}".`
  );
}

export function industryBookkeeping(args: IndustryBookkeepingArgs) {
  const { industry, query, country, section } = args;

  const base = {
    relatedTools: [...RELATED_TOOLS],
    snapshot: {
      lastGenerated: INDUSTRY_BOOKKEEPING_META.lastGenerated,
      industryCount: INDUSTRY_BOOKKEEPING_META.count,
    },
    ...(country ? { countryPointer: countryPointer(country) } : {}),
    disclaimer: DISCLAIMER,
  };

  // 1. Exact id hit (case-insensitive).
  if (industry) {
    const wanted = industry.trim().toUpperCase();
    const exact = INDUSTRY_BOOKKEEPING.find((b) => b.id.toUpperCase() === wanted);
    if (exact) {
      return {
        count: 1,
        matchedBy: 'id' as const,
        industry: renderIndustry(exact, section, country),
        alternatives: [],
        ...base,
      };
    }
  }

  // 2. Name-substring hits on `industry`, then free-text ranking over both.
  const needle = [industry, query].filter(Boolean).join(' ').trim();
  if (needle) {
    // A mistyped id ("RET.JEWELL") must not fall through to whatever shares its
    // sector prefix; it gets "did you mean" suggestions instead.
    const mistypedId = !query && /^[a-z]+\.[a-z0-9_]+$/i.test(needle);
    const scored = mistypedId ? [] : matchIndustries(needle);
    const matches = scored.filter((m) => m.score >= CONFIDENT_SCORE).map((m) => m.industry);
    const weakMatches = scored.filter((m) => m.score < CONFIDENT_SCORE).map((m) => m.industry);
    const named = new Set(industry ? industriesNamed(industry) : []);
    // Let `query` order the named industries when both arguments are given.
    const namedFirst = query
      ? [...matches.filter((b) => named.has(b)), ...named]
      : [...named];
    const ranked = [...new Set([...namedFirst, ...matches])];

    if (ranked.length > 0) {
      const [top, ...rest] = ranked;
      return {
        count: 1,
        matchedBy: 'search' as const,
        query: needle,
        industry: renderIndustry(top, section, country),
        alternatives: rest.slice(0, 5).map(summarize),
        ...base,
      };
    }

    // 3. No confident match → weak hits if any, else the closest names.
    return {
      count: 0,
      matchedBy: 'none' as const,
      query: needle,
      suggestions:
        weakMatches.length > 0 ? weakMatches.slice(0, 5).map(summarize) : closestNames(needle),
      hint: 'No industry matched. Call list_industries to browse the full catalog, or retry with a broader term.',
      ...base,
    };
  }

  // No industry/query given → point the caller at the lister.
  return {
    count: 0,
    matchedBy: 'none' as const,
    suggestions: [],
    hint: `Provide \`industry\` (an id like "RET.JEWEL" or a name substring) or a free-text \`query\`. Call list_industries to browse all ${INDUSTRY_BOOKKEEPING_META.count} supported industries.`,
    ...base,
  };
}
