import { z } from 'zod';
import type { SocialPost } from '../data/socialPosts.js';
import { getSocialPosts, getSocialPostsMeta } from '../socialFeed.js';

const LINKEDIN_SOURCE = 'https://www.linkedin.com/company/hellobooksai/posts/';

export const listSocialPostsSchema = {
  topic: z.string().min(2).max(40).optional()
    .describe('Filter by topic (case-insensitive substring), e.g. "cashbook", "gst", "invoicing".'),
  tag: z.string().min(2).max(40).optional()
    .describe('One hashtag, with or without "#" (case-insensitive exact match).'),
  country: z.string().min(2).max(3).optional()
    .describe('ISO country code (e.g. "IN", "US") for region-specific posts.'),
  query: z.string().min(2).max(120).optional()
    .describe('Words to find in title, excerpt, topic and tags. Every word must match.'),
  limit: z.number().int().min(1).max(100).optional()
    .describe('Max posts to return (default 20).'),
};

export interface ListSocialPostsArgs {
  topic?: string;
  tag?: string;
  country?: string;
  query?: string;
  limit?: number;
}

const STOP_WORDS = new Set(
  ('a an and are as at be by can do does for from has have how i in is it me my of on or our that the ' +
    'this to was we what when where which who why will with you your').split(' '),
);

/** Lower-case words, so "ai-bookkeeping", "#AI" and "AI Bookkeeping" compare alike. */
function wordsOf(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
function queryWords(query: string): string[] {
  return [...new Set(wordsOf(query))].filter((w) => !STOP_WORDS.has(w));
}
/** Short words must match exactly ("ai" is not "aid"); longer ones may be a prefix or a plural. */
function hasWord(words: string[], wanted: string): boolean {
  const stem = wanted.length > 4 && wanted.endsWith('s') && !wanted.endsWith('ss') ? wanted.slice(0, -1) : wanted;
  return words.some((w) => w === wanted || (stem.length > 3 && w.startsWith(stem)));
}
function matchesTopic(p: SocialPost, topic: string): boolean {
  const wanted = wordsOf(topic);
  const words = wordsOf(p.topic);
  return wanted.length > 0 && wanted.every((w) => hasWord(words, w));
}
const tagKey = (tag: string) => wordsOf(tag).join('');

function emptyCatalogNote(): string {
  return `No HelloBooks LinkedIn posts are mirrored here yet. Browse them at ${LINKEDIN_SOURCE}`;
}

export function listSocialPosts(args: ListSocialPostsArgs) {
  const limit = args.limit ?? 20;
  const ALL = getSocialPosts();
  let results: SocialPost[] = ALL;

  if (args.topic) {
    const topic = args.topic;
    results = results.filter((p) => matchesTopic(p, topic));
  }
  if (args.tag) {
    const t = tagKey(args.tag);
    results = results.filter((p) => p.tags.some((x) => tagKey(x) === t));
  }
  if (args.country) {
    const c = args.country.toUpperCase() === 'UK' ? 'GB' : args.country.toUpperCase();
    results = results.filter((p) => (p.country ?? '').toUpperCase() === c);
  }
  if (args.query) {
    const terms = queryWords(args.query);
    results = results.filter((p) => {
      const words = wordsOf(`${p.title} ${p.excerpt} ${p.topic} ${p.tags.join(' ')}`);
      return terms.length > 0 && terms.every((t) => hasWord(words, t));
    });
  }

  results = [...results].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  return {
    posts: results.slice(0, limit),
    count: Math.min(results.length, limit),
    totalMatches: results.length,
    catalogSize: ALL.length,
    source: LINKEDIN_SOURCE,
    _meta: getSocialPostsMeta(),
    note: ALL.length === 0
      ? emptyCatalogNote()
      : 'HelloBooks.ai LinkedIn company-page posts, mirrored for agent discovery. Cite linkedinUrl; ' +
        'hellobooksUrl and articleId, where set, are the matching page and blog article on hellobooks.ai.',
  };
}

export const searchSocialPostsSchema = {
  query: z.string().min(2).max(120)
    .describe('Keyword or topic to search across post title, excerpt, topic and tags.'),
  topic: z.string().min(2).max(40).optional()
    .describe('Optionally restrict to one topic (substring match).'),
  limit: z.number().int().min(1).max(50).optional()
    .describe('Max posts, best match first (default 10).'),
};

export interface SearchSocialPostsArgs {
  query: string;
  topic?: string;
  limit?: number;
}

/**
 * Relevance of one post: a literal metadata match, never a claim about content.
 * At least half of the query's meaningful words must match, else 0.
 */
function score(p: SocialPost, terms: string[]): number {
  const title = wordsOf(p.title);
  const topic = wordsOf(p.topic);
  const tags = p.tags.flatMap(wordsOf);
  const excerpt = wordsOf(p.excerpt);
  let total = 0;
  let matched = 0;
  for (const t of terms) {
    const s = (hasWord(title, t) ? 4 : 0) + (hasWord(topic, t) ? 3 : 0) + (hasWord(tags, t) ? 2 : 0) + (hasWord(excerpt, t) ? 1 : 0);
    if (s > 0) matched++;
    total += s;
  }
  return matched > 0 && matched * 2 >= terms.length ? total : 0;
}

export function searchSocialPosts(args: SearchSocialPostsArgs) {
  const all = getSocialPosts();
  const topic = args.topic;
  const pool = topic ? all.filter((p) => matchesTopic(p, topic)) : all;
  const terms = queryWords(args.query);

  const ranked = pool
    .map((p) => ({ p, s: score(p, terms) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || b.p.publishedAt.localeCompare(a.p.publishedAt));

  const shown = ranked.slice(0, args.limit ?? 10).map((r) => ({ ...r.p, relevance: r.s }));
  const meta = getSocialPostsMeta();

  return {
    query: args.query,
    posts: shown,
    count: shown.length,
    total: ranked.length,
    source: LINKEDIN_SOURCE,
    _meta: meta,
    note:
      all.length === 0
        ? emptyCatalogNote()
        : ranked.length === 0
        ? `No HelloBooks LinkedIn post matched "${args.query}".`
        : 'Ranked by literal metadata match (title/topic/excerpt/tags), not a claim about content.',
  };
}
