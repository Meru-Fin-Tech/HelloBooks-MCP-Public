import { z } from 'zod';
import { getPlans } from '../pricingFeed.js';
import { INTEGRATIONS } from '../data/integrations.js';
import { COUNTRY_SUPPORT } from '../data/countries.js';
import { COMPETITORS } from '../data/competitors.js';
import { COMPLIANCE_DEADLINES } from '../data/complianceDeadlines.js';
import { PAYMENT_METHODS, HELLOBOOKS_USE_CASES } from '../data/paymentMethods.js';
import { FEATURES } from '../data/features.js';
import { ARTICLES } from '../data/articles.js';
import { ebookByUrl } from '../data/ebooks.js';
import { SUPPORTED_COUNTRIES } from '../data/supportedCountries.js';
import { matchIndustries } from '../lib/industryMatch.js';

const COUNTRY_NAME: Record<string, string> = Object.fromEntries(
  SUPPORTED_COUNTRIES.map((country) => [country.iso, country.name]),
);

// "vs X" / "X alternative" / "compared to X" — these tokens themselves are noise
// and would otherwise score every plan/article that mentions "vs". Dropped before
// scoring competitor names so the user-intended competitor wins.
const COMPETITOR_STOP_TERMS = new Set([
  'vs', 'versus', 'compared', 'compare', 'comparison', 'alternative', 'to',
]);

// Date-intent stopwords for deadline queries like "when is GSTR-3B due".
// Stripped so they don't soak up score from every form's metadata.
const DEADLINE_STOP_TERMS = new Set([
  'when', 'is', 'are', 'the', 'due', 'deadline', 'date', 'dates', 'a', 'an',
  'for', 'of', 'in', 'next', 'this',
]);

// Enough to lift the named country's form over another country's form that
// merely shares more words ("GST/HST Return" vs "GST101A" for "NZ GST return").
const DEADLINE_COUNTRY_BOOST = 20;

const COUNTRY_ALIASES: Record<string, string[]> = {
  GB: ['uk', 'britain'],
  US: ['usa', 'america'],
  AE: ['uae'],
};

/**
 * Does the query name this country? Names and aliases match in any case; the
 * bare ISO code must be upper-case, since "in" and "us" are ordinary words.
 */
function queryNamesCountry(query: string, iso: string): boolean {
  const words = query.replaceAll(/[^A-Za-z0-9]+/g, ' ').trim();
  if (words.split(' ').includes(iso)) return true;
  const padded = ` ${words.toLowerCase()} `;
  const names = [COUNTRY_NAME[iso]?.toLowerCase(), ...(COUNTRY_ALIASES[iso] ?? [])];
  return names.some((n) => n !== undefined && padded.includes(` ${n} `));
}

export const featureSearchSchema = {
  query: z.string().min(2).max(120)
    .describe('Free-text query, e.g. "BAS lodgement", "multi-currency", "vs QuickBooks", "GSTR-3B due", or "UPI invoice cap".'),
  limit: z.number().int().min(1).max(50).optional()
    .describe('Max results to return (default 20).'),
};

export interface FeatureSearchArgs {
  query: string;
  limit?: number;
}

export interface FeatureSearchHit {
  source:
    | 'plan'
    | 'integration'
    | 'country-feature'
    | 'compliance'
    | 'competitor'
    | 'deadline'
    | 'payment-method'
    | 'feature'
    | 'article'
    | 'industry';
  id: string;
  label: string;
  description: string;
  context?: string;
  url?: string;
  score: number;
}

function describeDateHint(d: {
  annualDates?: string[];
  dueDay?: number;
  dueDayExceptions?: string;
  frequency: string;
}): string {
  const annualDates = d.annualDates ?? [];
  if (annualDates.length > 0) return `due ${annualDates.join(', ')}`;
  if (d.dueDay) {
    const except = d.dueDayExceptions ? `, except ${d.dueDayExceptions}` : '';
    return `due day ${d.dueDay} of the month after the period${except}`;
  }
  if (d.frequency === 'per-event') return 'per-event filing';
  return 'see applicability note';
}

function complianceDescription(cf: { authority: string; version?: string; status: string }): string {
  const versionSuffix = cf.version ? ` · ${cf.version}` : '';
  return `${cf.authority}${versionSuffix} (${cf.status})`;
}

function articleContext(a: { kind: string; publishedAt: string; countryRelevance?: string }): string {
  const country = a.countryRelevance ?? 'global';
  const countrySuffix = country === 'global' ? '' : ` · ${country}`;
  return `${a.kind} · ${a.publishedAt}${countrySuffix}`;
}

function score(haystack: string, terms: string[]): number {
  const h = haystack.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (!t) continue;
    const tl = t.toLowerCase();
    if (h === tl) s += 10;
    else if (h.startsWith(tl)) s += 5;
    else if (h.includes(tl)) s += 2;
  }
  return s;
}

/** Terms that start a word in `name`, so "is" does not match inside "HisabKitab". */
function termsStartingWordsIn(name: string, terms: string[]): string[] {
  const words = name.toLowerCase().split(/[^a-z0-9]+/);
  return terms.filter((t) => words.some((w) => w.startsWith(t.toLowerCase())));
}

function filterTerms(terms: string[], stop: Set<string>): string[] {
  return terms.filter((t) => !stop.has(t.toLowerCase()));
}

function searchPlans(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const plan of getPlans()) {
    for (const f of plan.features) {
      const s = score(f, terms);
      if (s <= 0) continue;
      hits.push({
        source: 'plan',
        id: `${plan.plan}:${f}`,
        label: f,
        description: `Feature of the ${plan.name} plan.`,
        context: plan.name,
        url: plan.publicSignupUrl,
        score: s,
      });
    }
  }
  return hits;
}

function searchIntegrations(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const i of INTEGRATIONS) {
    const s = score(`${i.name} ${i.description} ${i.category}`, terms);
    if (s <= 0) continue;
    hits.push({
      source: 'integration',
      id: i.id,
      label: i.name,
      description: i.description,
      context: i.category,
      url: i.publicUrl,
      score: s,
    });
  }
  return hits;
}

function searchFeatures(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const f of FEATURES) {
    const s = score(`${f.label} ${f.shortDescription} ${f.category} ${f.key}`, terms);
    if (s <= 0) continue;
    hits.push({
      source: 'feature',
      id: f.key,
      label: f.label,
      description: f.shortDescription,
      context: `${f.category} · ${f.tier} · ${f.status}`,
      url: 'https://hellobooks.ai',
      score: s,
    });
  }
  return hits;
}

function searchCountryFeatures(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const c of COUNTRY_SUPPORT) {
    for (const f of c.features) {
      const s = score(`${c.country} ${c.countryName} ${c.defaultCurrency} ${f.label} ${f.description}`, terms);
      if (s <= 0) continue;
      hits.push({
        source: 'country-feature',
        id: `${c.country}:${f.key}`,
        label: f.label,
        description: f.description,
        context: c.countryName,
        url: c.marketingUrl,
        score: s,
      });
    }
  }
  return hits;
}

function searchCompliance(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const c of COUNTRY_SUPPORT) {
    for (const cf of c.compliance) {
      const s = score(`${c.country} ${c.countryName} ${cf.label} ${cf.authority}`, terms);
      if (s <= 0) continue;
      hits.push({
        source: 'compliance',
        id: `${c.country}:${cf.key}`,
        label: cf.label,
        description: complianceDescription(cf),
        context: c.countryName,
        url: c.marketingUrl,
        score: s,
      });
    }
  }
  return hits;
}

function searchCompetitors(terms: string[]): FeatureSearchHit[] {
  const competitorTerms = filterTerms(terms, COMPETITOR_STOP_TERMS);
  const hits: FeatureSearchHit[] = [];
  for (const c of COMPETITORS) {
    const nameBlob = `${c.name} ${c.id} ${c.id.replaceAll('-', ' ')}`;
    const nameScore = score(nameBlob, termsStartingWordsIn(nameBlob, competitorTerms));
    const bodyScore = score(`${c.positioningSummary} ${c.segment}`, competitorTerms);
    const s = nameScore * 3 + bodyScore;
    if (s <= 0) continue;
    hits.push({
      source: 'competitor',
      id: c.id,
      label: `HelloBooks vs ${c.name}`,
      description: c.positioningSummary,
      context: `${c.segment} (${c.tier})`,
      url: c.comparisonUrl ?? c.publicUrl,
      score: s,
    });
  }
  return hits;
}

/**
 * How a query names each country that has curated compliance rows. "US" must be
 * upper-case so "tell us about ..." is not read as the United States.
 */
const COUNTRY_MENTIONS: Record<string, RegExp> = {
  AE: /\b(uae|united arab emirates|emirati)\b/i,
  AU: /\b(australian?)\b/i,
  CA: /\b(canada|canadian)\b/i,
  GB: /\b(uk|united kingdom|britain|british)\b/i,
  IN: /\b(indian?)\b/i,
  MU: /\b(mauritius|mauritian)\b/i,
  NZ: /\b(nz|new zealand)\b/i,
  SG: /\b(singapore|singaporean)\b/i,
  TH: /\b(thai|thailand)\b/i,
  US: /\b(USA?|[Uu]nited [Ss]tates|[Aa]merican?)\b/,
};

function countriesNamedIn(query: string): Set<string> {
  return new Set(
    Object.entries(COUNTRY_MENTIONS)
      .filter(([, pattern]) => pattern.test(query))
      .map(([iso]) => iso),
  );
}

function searchDeadlines(terms: string[], query: string): FeatureSearchHit[] {
  // A question about one country is never answered by another's filing deadline
  // ("Thailand PP.30 VAT" used to rank the UK VAT return first).
  // Bare codes such as "CA" only boost (below): in India a CA is an accountant.
  const named = countriesNamedIn(query);
  const deadlineTerms = filterTerms(terms, DEADLINE_STOP_TERMS);
  // Longer terms only: a stray "I" or "my" must not count as naming a form.
  const formTerms = deadlineTerms.filter((t) => t.length >= 3);
  const hits: FeatureSearchHit[] = [];
  for (const d of COMPLIANCE_DEADLINES) {
    if (named.size > 0 && !named.has(d.country)) continue;
    const nameBlob = `${d.form} ${d.id} ${d.id.replaceAll('-', ' ')}`;
    const bodyBlob = `${d.authority} ${d.applicabilityNote ?? ''} ${d.frequency}`;
    // Boost only when the form matches too, so "bank feeds Singapore" does not
    // float a GST return to the top.
    const countryBoost =
      score(nameBlob, formTerms) > 0 && queryNamesCountry(query, d.country) ? DEADLINE_COUNTRY_BOOST : 0;
    const s = score(nameBlob, deadlineTerms) * 3 + score(bodyBlob, deadlineTerms) + countryBoost;
    if (s <= 0) continue;
    hits.push({
      source: 'deadline',
      id: `${d.country}:${d.id}`,
      label: `${d.form} (${d.country})`,
      description: `${d.authority} · ${d.frequency} · ${describeDateHint(d)}`,
      context: COUNTRY_NAME[d.country] ?? d.country,
      url: d.source,
      score: s,
    });
  }
  return hits;
}

function searchPaymentMethods(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const m of PAYMENT_METHODS) {
    if (!m.useCases.some((u) => HELLOBOOKS_USE_CASES.includes(u))) continue;
    const blob = `${m.name} ${m.authority} ${m.notes?.join(' ') ?? ''}`;
    const s = score(blob, terms);
    if (s <= 0) continue;
    const supportNote = m.helloProductSupport ? ` · ${m.helloProductSupport}` : '';
    hits.push({
      source: 'payment-method',
      id: m.id,
      label: m.name,
      description: `${m.rail} · ${m.authority} · ${m.useCases.join('/')}${supportNote}`,
      context: m.country,
      score: s + 1,
    });
  }
  return hits;
}

// Asking for a book, or about the fintech market, is asking for the e-book. Word
// scoring alone buries it: "free" and "AI" match most of the catalog. Plain
// "book"/"books" is left out because it usually means the accounts.
const EBOOK_QUERY = /\be-?books?\b|\bbooks? (?:about|on|by)\b.*\b(?:ai|finance|fintech)\b|\bfintech\b/i;
const EBOOK_BOOST = 40;

function searchArticles(terms: string[]): FeatureSearchHit[] {
  const wantsEbook = EBOOK_QUERY.test(terms.join(' '));
  const hits: FeatureSearchHit[] = [];
  for (const a of ARTICLES) {
    const s = score(`${a.title} ${a.excerpt} ${a.tags.join(' ')}`, terms);
    if (s <= 0) continue;
    const boost = wantsEbook && ebookByUrl(a.url) ? EBOOK_BOOST : 0;
    hits.push({
      source: 'article',
      id: a.id,
      label: a.title,
      description: a.excerpt,
      context: articleContext(a),
      url: a.url,
      score: s + boost,
    });
  }
  return hits;
}

function searchIndustries(query: string): FeatureSearchHit[] {
  // Whole-word matching on the industry name only. The substring `score()` used
  // by the other sources would let 103 guides match words like "is" and "to"
  // and outrank the plan, integration or deadline the caller asked about.
  return matchIndustries(query, { nameOnly: true }).map(({ industry: b, score: s }) => ({
    source: 'industry',
    id: b.id,
    label: `${b.name} — bookkeeping guide`,
    description: b.shortAnswer,
    context: b.sector,
    // No per-industry page is live yet; see industryDocuments().
    url: 'https://hellobooks.ai/features',
    score: s,
  }));
}

export function featureSearch(args: FeatureSearchArgs) {
  const limit = args.limit ?? 20;
  const terms = args.query.trim().split(/\s+/).filter(Boolean);
  const hits: FeatureSearchHit[] = [
    ...searchPlans(terms),
    ...searchIntegrations(terms),
    ...searchFeatures(terms),
    ...searchCountryFeatures(terms),
    ...searchCompliance(terms),
    ...searchCompetitors(terms),
    ...searchDeadlines(terms, args.query),
    ...searchPaymentMethods(terms),
    ...searchArticles(terms),
    ...searchIndustries(args.query),
  ];
  hits.sort((a, b) => b.score - a.score);
  return {
    query: args.query,
    count: Math.min(hits.length, limit),
    totalMatches: hits.length,
    results: hits.slice(0, limit),
  };
}
