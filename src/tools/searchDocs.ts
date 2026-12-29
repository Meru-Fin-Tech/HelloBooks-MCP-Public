import { z } from 'zod';
import { getKbArticles, getKbPassages, getKbInfo, getKbMeta } from '../knowledgeBaseFeed.js';
import type { KbArticle, KbPassage } from '../data/knowledgeBase.js';
import { matchesWord, queryTerms, toWords } from '../lib/searchTerms.js';

export const searchDocsSchema = {
  query: z.string().min(2).max(160)
    .describe(
      'A question or keywords about USING HelloBooks — how-to and help, e.g. ' +
      '"how to record bulk bill payments", "reconcile a bank feed", "set up ' +
      'GST", "import customers". Searches the HelloBooks support knowledge base ' +
      '(docs guides + help articles). Not for pricing (use list_plans) or ' +
      'feature availability (use list_features / feature_search).',
    ),
  limit: z.number().int().min(1).max(25).optional()
    .describe('Max results to return (default 8).'),
};

export interface SearchDocsArgs {
  query: string;
  limit?: number;
}

interface DocHit {
  type: 'passage' | 'article';
  title: string;
  heading?: string;
  url: string;
  snippet: string;
  category?: string;
  updatedAt?: string;
  score: number;
}

/** At most this many passages per article, so one long guide cannot fill the page. */
const MAX_PASSAGES_PER_ARTICLE = 3;

function truncate(text: string, max = 280): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

interface Candidate {
  slug: string;
  hit: Omit<DocHit, 'score'>;
  head: Set<string>;
  body: Set<string>;
}

/** Tokenising ~700 passages per question is wasteful; a feed refresh brings new objects, so entries expire with it. */
const cache = new WeakMap<object, Candidate>();

function cached<T extends object>(source: T, build: (s: T) => Candidate): Candidate {
  let c = cache.get(source);
  if (!c) {
    c = build(source);
    cache.set(source, c);
  }
  return c;
}

function passageCandidate(p: KbPassage): Candidate {
  return {
    slug: p.slug,
    hit: { type: 'passage', title: p.title, heading: p.heading, url: p.url, snippet: truncate(p.text), updatedAt: p.updatedAt },
    head: new Set(toWords(`${p.title} ${p.heading}`)),
    body: new Set(toWords(p.text)),
  };
}

function articleCandidate(a: KbArticle): Candidate {
  return {
    slug: a.slug,
    hit: { type: 'article', title: a.title, url: a.url, snippet: truncate(a.summary), category: a.category, updatedAt: a.updatedAt },
    head: new Set(toWords(a.title)),
    body: new Set(toWords(`${a.summary} ${a.keywords.join(' ')} ${a.category}`)),
  };
}

/**
 * Rank candidates. Rare words count for more than common ones ("reconcile" over
 * "bill"), title/heading matches count 3×, and a candidate must cover at least
 * half of the query's words, so an off-topic question returns nothing.
 */
function rank(candidates: Candidate[], terms: string[]): DocHit[] {
  if (terms.length === 0) return [];
  const matches = candidates.map((c) => terms.map((t) => {
    if (matchesWord(c.head, t)) return 3;
    return matchesWord(c.body, t) ? 1 : 0;
  }));
  const weights = terms.map((_, i) => Math.log(1 + candidates.length / (1 + matches.filter((m) => m[i] > 0).length)));
  return candidates
    .flatMap((c, n) => {
      const covered = matches[n].filter((m) => m > 0).length / terms.length;
      if (covered < 0.5) return [];
      const raw = matches[n].reduce<number>((sum, m, i) => sum + m * weights[i], 0);
      return [{ slug: c.slug, hit: { ...c.hit, score: raw * covered } }];
    })
    .sort((a, b) => b.hit.score - a.hit.score)
    .filter(perArticleCap())
    .map((x) => x.hit);
}

function perArticleCap() {
  const seen = new Map<string, number>();
  return (x: { slug: string; hit: DocHit }): boolean => {
    if (x.hit.type !== 'passage') return true;
    const n = (seen.get(x.slug) ?? 0) + 1;
    seen.set(x.slug, n);
    return n <= MAX_PASSAGES_PER_ARTICLE;
  };
}

/** The product's own name is in almost every title, and "set up X" is a question about X. */
const NOISE_WORDS = new Set(['hellobook', 'set', 'setup', 'up']);

export function searchDocs(args: SearchDocsArgs) {
  const limit = args.limit ?? 8;
  const info = getKbInfo();
  const hits = rank(
    [...getKbPassages().map((p) => cached(p, passageCandidate)), ...getKbArticles().map((a) => cached(a, articleCandidate))],
    queryTerms(args.query, NOISE_WORDS),
  );

  const results = hits.slice(0, limit).map(({ score: _score, ...rest }) => rest);

  return {
    query: args.query,
    count: results.length,
    totalMatches: hits.length,
    results,
    canonicalRoot: info.canonicalRoot,
    supportEmail: info.supportEmail,
    answerPolicy: info.answerPolicy,
    guidance:
      'HelloBooks support knowledge base (how-to guides + help articles). ' +
      'Answer only from the returned passages and cite their URLs; for an ' +
      'uncertain or account-specific question, refer the user to the support ' +
      `email (${info.supportEmail}). Do not invent steps. If nothing matches, ` +
      'point the user to the docs home at ' +
      `${info.canonicalRoot}.`,
    _meta: getKbMeta(),
  };
}
