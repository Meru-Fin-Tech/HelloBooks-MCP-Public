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
import { getHsnCatalog } from '../hsnFeed.js';
import { gstLabel } from '../data/hsnCodes.js';
import { getKbArticles, getKbPassages } from '../knowledgeBaseFeed.js';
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

// Words that ask what HelloBooks itself costs.
const PRICING_TERMS = new Set([
  'price', 'prices', 'pricing', 'cost', 'costs', 'plan', 'plans', 'tier', 'tiers',
  'subscription', 'subscriptions',
]);

// Words that can sit beside a pricing term without changing what is being asked.
const PRICING_FILLER_TERMS = new Set([
  'hellobooks', 'hellobooks.ai', 'how', 'much', 'what', 'which', 'does', 'do', 'is', 'are',
  'the', 'a', 'an', 'and', 'of', 'for', 'in', 'to', 'your', 'you', 'have', 'list', 'per',
  'month', 'monthly', 'year', 'yearly', 'annual', 'usa', 'uk', 'uae',
]);

const COUNTRY_TERMS = new Set(
  SUPPORTED_COUNTRIES.flatMap((country) => [
    country.iso.toLowerCase(),
    ...country.name.toLowerCase().split(/\s+/),
  ]),
);

const CORE_PLANS = new Set(['free', 'starter', 'pro', 'business', 'scale']);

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
    | 'hsn'
    | 'knowledge-base'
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

/**
 * Plan hits for a question about HelloBooks' own pricing ("pricing", "how much
 * does HelloBooks cost", "pro plan price"). Plan bullets rarely contain the word
 * "pricing", so word matching alone ranks unrelated features above the plans.
 *
 * Any other subject in the query ("Shopify pricing", "payroll cost", "pricing vs
 * Xero") means the question is not only about our plans, so it returns nothing
 * and the normal ranking stands. `floor` is the best score found elsewhere.
 */
function searchPlanPricing(terms: string[], floor: number): FeatureSearchHit[] {
  const words = terms
    .map((t) => t.toLowerCase().replaceAll(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''))
    .filter(Boolean);
  const plans = getPlans();
  const planIds = new Set<string>(plans.map((p) => p.plan));
  if (!words.some((w) => PRICING_TERMS.has(w))) return [];
  const onlyAboutPricing = words.every(
    (w) =>
      PRICING_TERMS.has(w) || PRICING_FILLER_TERMS.has(w) || COUNTRY_TERMS.has(w) || planIds.has(w),
  );
  if (!onlyAboutPricing) return [];
  return plans.map((plan) => ({
    source: 'plan',
    id: `${plan.plan}:pricing`,
    label: `${plan.name} plan pricing`,
    description: plan.tagline,
    context: plan.name,
    url: plan.publicSignupUrl,
    score: floor + 1 + (CORE_PLANS.has(plan.plan) ? 1 : 0) + (words.includes(plan.plan) ? 2 : 0),
  }));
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

// The HSN set and the help centre are reference text, not a curated catalog:
// hundreds of rows of ordinary prose. Scored like the catalogs above (any
// substring, every word), "is" hits "this" and long guides outrank the deadline
// or plan the caller asked for. So they match whole words, ignore filler, and
// only take the top spot when the query is really for them.
const REFERENCE_STOP_TERMS = new Set([
  'a', 'an', 'and', 'are', 'at', 'be', 'by', 'can', 'do', 'does', 'for', 'from', 'hellobooks',
  'how', 'i', 'in', 'is', 'it', 'many', 'me', 'much', 'my', 'of', 'on', 'or', 'our', 'should',
  'that', 'the', 'there', 'this', 'to', 'use', 'using', 'vs', 'we', 'what', 'when', 'where',
  'which', 'with', 'you', 'your',
]);

// Words that say "I want an HSN lookup" rather than naming the goods.
const HSN_INTENT_TERMS = new Set([
  'hsn', 'sac', 'gst', 'tax', 'code', 'codes', 'rate', 'rates', 'number', 'percent', 'india',
]);

/** Distinct lower-case words of the query, minus filler. "GSTR-3B" stays whole. */
function referenceTerms(query: string): string[] {
  const words = query.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? [];
  return [...new Set(words)].filter((w) => !REFERENCE_STOP_TERMS.has(w));
}

/** Whole-word matcher that also accepts the other of singular / plural. */
function wordPattern(term: string): RegExp {
  let stem = term;
  if (/[^s]s$/.test(term) && term.length > 3) {
    stem = term.endsWith('ies') ? term.slice(0, -3) : term.slice(0, -1);
  } else if (/[^aeiou]y$/.test(term)) {
    stem = term.slice(0, -1);
  }
  return new RegExp(String.raw`\b${stem}(?:s|es|y|ies)?\b`, 'i');
}

function searchHsnCodes(query: string): FeatureSearchHit[] {
  const words = referenceTerms(query);
  const namesHsn = words.includes('hsn') || words.includes('sac');
  const wantsRate = namesHsn
    || ((words.includes('gst') || words.includes('tax')) && (words.includes('rate') || words.includes('rates')));
  const subject = words.filter((w) => !HSN_INTENT_TERMS.has(w));
  // A bare number is a code; inside a sentence it needs "HSN"/"SAC" beside it,
  // or "1099 article" and "2026" would be read as codes.
  // Letters in another script are dropped from `words`, so check the query too:
  // the Thai form "ภ.พ.30" is not code 30.
  const bareNumber = words.length === 1 && !/\p{L}/u.test(query);
  const code = subject.length === 1 && /^\d{2,8}$/.test(subject[0]) && (namesHsn || bareNumber)
    ? subject[0]
    : null;
  // A number that is not a code describes no goods ("30" is in "chapter 30").
  if (!code && subject.every((w) => /^\d+$/.test(w))) return [];
  const patterns = code ? [] : subject.map(wordPattern);

  const hits: FeatureSearchHit[] = [];
  for (const row of getHsnCatalog().codes) {
    let s = 0;
    if (code) {
      if (row.code === code) s = 100;
      else if (row.formerCode && code.startsWith(row.formerCode)) s = 90; // retired code, same goods
      else if (row.code.startsWith(code)) s = 40;
    } else if (patterns.length > 0) {
      const text = `${row.description} ${row.keywords ?? ''}`;
      const matched = patterns.filter((re) => re.test(text)).length;
      const all = matched === patterns.length;
      // Without lookup intent a service description ("accounting services") is
      // indistinguishable from a product question, so only goods rank high.
      if (all && wantsRate) s = 60;
      else if (all) s = row.kind === 'goods' ? 15 + matched * 3 : matched * 2;
      else if (wantsRate) s = matched * 2;
    }
    if (s <= 0) continue;
    hits.push({
      source: 'hsn',
      id: row.code,
      label: `HSN/SAC ${row.code} — ${row.description}`,
      description: `${row.gst === null ? '' : 'GST '}${gstLabel(row)} · ${row.kind}${row.rateNote ? ` · ${row.rateNote}` : ''}`,
      context: row.kind === 'goods' ? 'HSN (goods)' : 'SAC (service)',
      url: 'https://hellobooks.ai/tools/hsn-code-search',
      score: s,
    });
  }
  return hits;
}

// "How do I …", or a query that opens with the task itself.
const HOW_TO_QUERY =
  /^\s*(?:add|apply|connect|create|disconnect|export|import|invite|reconcile|record|set\s?up)\b|\bhow\s+(?:do|to|can|should)\b/i;
const HOW_TO_BOOST = 4;

// Knowledge-base ranking runs at ARTICLE granularity (one hit per article, so
// `search`/`fetch` cite the whole guide), counting the article's single best
// passage when the live feed has supplied passages. The score scales with how
// much of the query the guide covers, and is boosted only for how-to questions:
// "bank feeds" should lead with the feature, "how do I reconcile" with the guide.
function searchKnowledgeBase(query: string): FeatureSearchHit[] {
  const terms = referenceTerms(query);
  if (terms.length === 0) return [];
  // Prefix match on longer words, so "reconcile" / "payment" reach their forms.
  const patterns = terms.map((t) => (t.length >= 4 ? new RegExp(String.raw`\b${t.replace(/(?:e|s)$/, '')}`, 'i') : wordPattern(t)));
  const matchedIn = (text: string) => patterns.map((re) => re.test(text));
  const count = (flags: boolean[]) => flags.filter(Boolean).length;
  const boost = HOW_TO_QUERY.test(query) ? HOW_TO_BOOST : 1;

  const bestPassage = new Map<string, { score: number; any: boolean[] }>();
  for (const p of getKbPassages()) {
    const head = matchedIn(p.heading);
    const body = matchedIn(p.text);
    const s = (count(head) + count(body)) * 0.5;
    if (s > (bestPassage.get(p.slug)?.score ?? 0)) {
      bestPassage.set(p.slug, { score: s, any: head.map((h, i) => h || body[i]) });
    }
  }

  const hits: FeatureSearchHit[] = [];
  for (const a of getKbArticles()) {
    const title = matchedIn(a.title);
    const meta = matchedIn(`${a.summary} ${a.keywords.join(' ')} ${a.category}`);
    const passage = bestPassage.get(a.slug);
    const coverage = count(title.map((t, i) => t || meta[i] || (passage?.any[i] ?? false))) / terms.length;
    if (coverage < 0.5) continue;
    const s = (count(title) * 2 + count(meta) * 0.5 + (passage?.score ?? 0)) * coverage * boost;
    if (s <= 0) continue;
    hits.push({
      source: 'knowledge-base',
      id: a.slug,
      label: a.title,
      description: a.summary,
      context: a.category,
      url: a.url,
      score: s,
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
    ...searchHsnCodes(args.query),
    ...searchKnowledgeBase(args.query),
    ...searchIndustries(args.query),
  ];
  hits.push(...searchPlanPricing(terms, Math.max(0, ...hits.map((h) => h.score))));
  hits.sort((a, b) => b.score - a.score);
  return {
    query: args.query,
    count: Math.min(hits.length, limit),
    totalMatches: hits.length,
    results: hits.slice(0, limit),
  };
}
