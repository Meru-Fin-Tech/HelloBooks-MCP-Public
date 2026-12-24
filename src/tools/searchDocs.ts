import { z } from 'zod';
import { getKbArticles, getKbPassages, getKbInfo, getKbMeta } from '../knowledgeBaseFeed.js';
import type { KbArticle, KbPassage } from '../data/knowledgeBase.js';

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

/** Weighted substring score: exact 10, prefix 5, substring 2, summed over terms. */
function score(haystack: string, terms: string[]): number {
  const h = haystack.toLowerCase();
  let s = 0;
  for (const t of terms) {
    if (!t) continue;
    if (h === t) s += 10;
    else if (h.startsWith(t)) s += 5;
    else if (h.includes(t)) s += 2;
  }
  return s;
}

function truncate(text: string, max = 280): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function passageHit(p: KbPassage, terms: string[]): DocHit | null {
  // Heading/title matches weigh 3×; body text matches count once.
  const headScore = score(`${p.title} ${p.heading}`, terms) * 3;
  const bodyScore = score(p.text, terms);
  const s = headScore + bodyScore;
  if (s <= 0) return null;
  return {
    type: 'passage',
    title: p.title,
    heading: p.heading,
    url: p.url,
    snippet: truncate(p.text),
    updatedAt: p.updatedAt,
    score: s,
  };
}

function articleHit(a: KbArticle, terms: string[]): DocHit | null {
  const titleScore = score(a.title, terms) * 3;
  const bodyScore = score(`${a.summary} ${a.keywords.join(' ')} ${a.category}`, terms);
  const s = titleScore + bodyScore;
  if (s <= 0) return null;
  return {
    type: 'article',
    title: a.title,
    url: a.url,
    snippet: truncate(a.summary),
    category: a.category,
    updatedAt: a.updatedAt,
    score: s,
  };
}

export function searchDocs(args: SearchDocsArgs) {
  const limit = args.limit ?? 8;
  const terms = args.query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  const passages = getKbPassages();
  const articles = getKbArticles();
  const info = getKbInfo();

  const hits: DocHit[] = [];
  for (const p of passages) {
    const h = passageHit(p, terms);
    if (h) hits.push(h);
  }
  for (const a of articles) {
    const h = articleHit(a, terms);
    if (h) hits.push(h);
  }
  hits.sort((a, b) => b.score - a.score);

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
