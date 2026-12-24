import { z } from 'zod';
import { getPlans } from '../pricingFeed.js';
import { INTEGRATIONS } from '../data/integrations.js';
import { COUNTRY_SUPPORT } from '../data/countries.js';
import { COMPETITORS } from '../data/competitors.js';
import { COMPLIANCE_DEADLINES } from '../data/complianceDeadlines.js';
import { PAYMENT_METHODS, HELLOBOOKS_USE_CASES } from '../data/paymentMethods.js';
import { FEATURES } from '../data/features.js';
import { ARTICLES } from '../data/articles.js';
import { SUPPORTED_COUNTRIES } from '../data/supportedCountries.js';
import { getHsnCatalog } from '../hsnFeed.js';
import { getKbArticles, getKbPassages } from '../knowledgeBaseFeed.js';
import type { HsnCode } from '../data/hsnCodes.js';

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
    | 'knowledge-base';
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
  frequency: string;
}): string {
  const annualDates = d.annualDates ?? [];
  if (annualDates.length > 0) return `due ${annualDates.join(', ')}`;
  if (d.dueDay) return `due day ${d.dueDay} of the period`;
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
    const nameScore = score(`${c.name} ${c.id} ${c.id.replaceAll('-', ' ')}`, competitorTerms);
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

function searchDeadlines(terms: string[]): FeatureSearchHit[] {
  const deadlineTerms = filterTerms(terms, DEADLINE_STOP_TERMS);
  const hits: FeatureSearchHit[] = [];
  for (const d of COMPLIANCE_DEADLINES) {
    const nameBlob = `${d.form} ${d.id} ${d.id.replaceAll('-', ' ')}`;
    const bodyBlob = `${d.authority} ${d.applicabilityNote ?? ''} ${d.frequency}`;
    const s = score(nameBlob, deadlineTerms) * 3 + score(bodyBlob, deadlineTerms);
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

function searchArticles(terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const a of ARTICLES) {
    const s = score(`${a.title} ${a.excerpt} ${a.tags.join(' ')}`, terms);
    if (s <= 0) continue;
    hits.push({
      source: 'article',
      id: a.id,
      label: a.title,
      description: a.excerpt,
      context: articleContext(a),
      url: a.url,
      score: s,
    });
  }
  return hits;
}

// HSN/SAC code scoring mirrors the dedicated search_hsn tool: a code match
// (exact/prefix/substring) outranks a description match, so an exact code query
// lands top. `q` is the whole lowercased query; `terms` are its words.
function scoreHsn(row: HsnCode, q: string, terms: string[]): number {
  let s = 0;
  const code = row.code.toLowerCase();
  if (code === q) s += 100;
  else if (code.startsWith(q)) s += 40;
  else if (code.includes(q)) s += 10;

  const desc = row.description.toLowerCase();
  let descHits = 0;
  for (const t of terms) {
    if (t && desc.includes(t.toLowerCase())) descHits += 1;
  }
  if (terms.length > 0 && descHits === terms.length) s += 15 + descHits * 3;
  else if (descHits > 0) s += descHits * 2;
  return s;
}

function searchHsnCodes(q: string, terms: string[]): FeatureSearchHit[] {
  const hits: FeatureSearchHit[] = [];
  for (const row of getHsnCatalog().codes) {
    const s = scoreHsn(row, q, terms);
    if (s <= 0) continue;
    hits.push({
      source: 'hsn',
      id: row.code,
      label: `HSN/SAC ${row.code} — ${row.description}`,
      description: `GST ${row.gst}% · ${row.kind}`,
      context: row.kind === 'goods' ? 'HSN (goods)' : 'SAC (service)',
      url: 'https://hellobooks.ai/tools/hsn-code-search',
      score: s,
    });
  }
  return hits;
}

// Knowledge-base ranking runs at ARTICLE granularity (one hit per article, so
// `search`/`fetch` cite the whole guide), but folds in the best passage score
// for that article when the live feed has supplied passages — article summaries
// alone (the baked snapshot) keep recall sane when offline.
function searchKnowledgeBase(terms: string[]): FeatureSearchHit[] {
  const bestPassage = new Map<string, number>();
  for (const p of getKbPassages()) {
    const s = score(`${p.title} ${p.heading}`, terms) * 3 + score(p.text, terms);
    if (s <= 0) continue;
    if (s > (bestPassage.get(p.slug) ?? 0)) bestPassage.set(p.slug, s);
  }
  const hits: FeatureSearchHit[] = [];
  for (const a of getKbArticles()) {
    const base =
      score(a.title, terms) * 3 +
      score(`${a.summary} ${a.keywords.join(' ')} ${a.category}`, terms);
    const s = base + (bestPassage.get(a.slug) ?? 0);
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

export function featureSearch(args: FeatureSearchArgs) {
  const limit = args.limit ?? 20;
  const q = args.query.trim().toLowerCase();
  const terms = args.query.trim().split(/\s+/).filter(Boolean);
  const hits: FeatureSearchHit[] = [
    ...searchPlans(terms),
    ...searchIntegrations(terms),
    ...searchFeatures(terms),
    ...searchCountryFeatures(terms),
    ...searchCompliance(terms),
    ...searchCompetitors(terms),
    ...searchDeadlines(terms),
    ...searchPaymentMethods(terms),
    ...searchArticles(terms),
    ...searchHsnCodes(q, terms),
    ...searchKnowledgeBase(terms),
  ];
  hits.sort((a, b) => b.score - a.score);
  return {
    query: args.query,
    count: Math.min(hits.length, limit),
    totalMatches: hits.length,
    results: hits.slice(0, limit),
  };
}
