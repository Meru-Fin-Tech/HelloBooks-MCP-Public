import {
  INDUSTRY_BOOKKEEPING,
  type IndustryBookkeeping,
} from '../data/industryBookkeeping.js';

/**
 * Free-text → industry matching, shared by `industry_bookkeeping_faq` and the
 * unified `feature_search` / `search` ranking.
 *
 * Matches whole words (with light stemming), never raw substrings: with
 * substrings, "I own a restaurant in Mumbai" scored "in" and "own" inside
 * unrelated account names and answered with the Crypto guide.
 *
 * The section prose is deliberately not searched. It is boilerplate shared by
 * most industries, so it adds noise rather than signal.
 */

/** Grammar and question words that say nothing about the trade. */
const STOP_WORDS = new Set([
  'a', 'about', 'am', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does',
  'for', 'from', 'get', 'has', 'have', 'help', 'how', 'i', 'in', 'is', 'it', 'its', 'keep',
  'me', 'my', 'need', 'of', 'on', 'or', 'our', 'own', 'run', 'running', 'should', 'start',
  'that', 'the', 'their', 'this', 'to', 'use', 'want', 'we', 'what', 'when', 'which', 'who',
  'with', 'you', 'your',
  // Every guide is about bookkeeping, so these do not discriminate either.
  'account', 'accounting', 'accounts', 'book', 'bookkeeping', 'books', 'hellobooks',
]);

/** Words in industry names that fit almost any business. They only break ties. */
const GENERIC_WORDS = new Set([
  'agency', 'business', 'center', 'company', 'firm', 'general', 'management', 'multi', 'owner',
  'service', 'services', 'shop', 'single', 'small', 'store', 'work',
]);

/**
 * Words that name a trade but are far more often a question about the product
 * ("tax deadlines", "free accounting app"). Weak in unified search only.
 */
const PRODUCT_WORDS = new Set([
  'ai', 'analytics', 'app', 'cloud', 'commission', 'custom', 'data', 'development', 'mobile',
  'online', 'processing', 'security', 'software', 'subscription', 'tax',
]);

/** Everyday words → the word the catalog uses. */
const ALIASES: Record<string, string> = {
  amazon: 'ecommerce',
  attorney: 'law',
  barber: 'salon',
  chemists: 'chemist',
  church: 'religious',
  clothes: 'apparel',
  clothing: 'apparel',
  dentist: 'dental',
  dentists: 'dental',
  doctor: 'clinic',
  flipkart: 'ecommerce',
  jeweler: 'jewellery',
  jeweller: 'jewellery',
  jewellers: 'jewellery',
  jewelry: 'jewellery',
  lawyer: 'law',
  lawyers: 'law',
  mosque: 'religious',
  nonprofit: 'ngo',
  shopify: 'ecommerce',
  temple: 'religious',
};

const STRONG_NAME = 6;
const STRONG_ID = 5;
const STEM_NAME = 4;
const SECTOR = 3;
const ACCOUNT = 2;
const WEAK = 1;

function words(text: string): string[] {
  return text
    // "IT" the trade, as opposed to "it" the pronoun.
    .replaceAll(/\bIT\b/g, 'itservices')
    .toLowerCase()
    .replaceAll(/\be-?commerce\b/g, 'ecommerce')
    .replaceAll(/\bnon-profit\b/g, 'nonprofit')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
}

/** farmer/farming → farm, consultant/consultancy → consult, cafes → cafe. */
function stem(word: string): string {
  let w = word;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  for (const suffix of ['ancy', 'ing', 'ist', 'ant', 'er', 'y']) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 4) return w.slice(0, -suffix.length);
  }
  return w;
}

interface Field {
  exact: Set<string>;
  stems: Set<string>;
}

function field(text: string): Field {
  const all = words(text);
  return { exact: new Set(all), stems: new Set(all.map(stem)) };
}

const INDEX = INDUSTRY_BOOKKEEPING.map((industry) => ({
  industry,
  name: field(industry.name),
  id: field(industry.id),
  sector: field(industry.sector),
  accounts: field(industry.specializedAccounts.join(' ')),
}));

/**
 * Below this, the only evidence is a single ledger-name word ("repair" in an
 * Electronics Retail account). Good enough to suggest, not to answer with.
 */
export const CONFIDENT_SCORE = SECTOR;

export interface IndustryMatch {
  industry: IndustryBookkeeping;
  score: number;
}

export interface MatchOptions {
  /**
   * Unified search: rank on the industry's own name only, and treat product
   * vocabulary as weak, so guides never crowd out plan/feature/deadline hits.
   */
  nameOnly?: boolean;
}

function scoreEntry(
  entry: (typeof INDEX)[number],
  terms: string[],
  { nameOnly = false }: MatchOptions,
): number {
  let strong = 0;
  let weak = 0;
  for (const t of terms) {
    const s = stem(t);
    if (GENERIC_WORDS.has(t) || (nameOnly && PRODUCT_WORDS.has(t))) {
      if (entry.name.stems.has(s)) weak += WEAK;
    } else if (entry.name.exact.has(t)) strong += STRONG_NAME;
    else if (entry.name.stems.has(s)) strong += STEM_NAME;
    else if (nameOnly) continue;
    else if (entry.id.exact.has(t)) strong += STRONG_ID;
    else if (entry.sector.stems.has(s)) strong += SECTOR;
    else if (entry.accounts.stems.has(s)) strong += ACCOUNT;
  }
  // A generic word alone ("my small business") is not a match.
  return strong > 0 ? strong + weak : 0;
}

/** Industries matching a free-text description, best first; catalog order breaks ties. */
export function matchIndustries(text: string, options: MatchOptions = {}): IndustryMatch[] {
  const terms = [
    ...new Set(
      words(text)
        .filter((w) => !STOP_WORDS.has(w))
        .map((w) => ALIASES[w] ?? w),
    ),
  ];
  return INDEX.map((entry) => ({
    industry: entry.industry,
    score: scoreEntry(entry, terms, options),
  }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
}

/**
 * Industries whose name or id contains `needle` literally, for the `industry`
 * argument. Matches at a word start, so "it" finds "IT Services" and not
 * "Fitness"; needles of 4+ characters may also match mid-word.
 */
export function industriesNamed(needle: string): IndustryBookkeeping[] {
  const n = needle.trim().toLowerCase();
  if (n.length < 2) return [];
  const atWordStart: IndustryBookkeeping[] = [];
  const midWord: IndustryBookkeeping[] = [];
  for (const b of INDUSTRY_BOOKKEEPING) {
    const haystack = `${b.name} ${b.id}`.toLowerCase();
    let at = haystack.indexOf(n);
    if (at < 0) continue;
    while (at > 0 && /[a-z0-9]/.test(haystack[at - 1])) {
      at = haystack.indexOf(n, at + 1);
    }
    if (at >= 0) atWordStart.push(b);
    else if (n.length >= 4) midWord.push(b);
  }
  return [...atWordStart, ...midWord];
}
