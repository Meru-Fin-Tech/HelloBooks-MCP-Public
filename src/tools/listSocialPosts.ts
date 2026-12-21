import { z } from 'zod';
import type { SocialPost } from '../data/socialPosts.js';
import { getSocialPosts, getSocialPostsMeta } from '../socialFeed.js';

const LINKEDIN_SOURCE = 'https://www.linkedin.com/company/hellobooksai/posts/';

export const listSocialPostsSchema = {
  topic: z.string().min(2).max(40).optional()
    .describe('Filter by topic (case-insensitive substring), e.g. "cashbook", "gst", "invoicing".'),
  tag: z.string().min(2).max(40).optional()
    .describe('Single hashtag/tag to filter on (case-insensitive substring).'),
  country: z.string().min(2).max(3).optional()
    .describe('ISO country code (e.g. "IN", "US") for region-specific posts.'),
  query: z.string().min(2).max(120).optional()
    .describe('Free-text AND-match against title, excerpt, topic and tags.'),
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

function matchesQuery(p: SocialPost, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const hay = `${p.title} ${p.excerpt} ${p.topic} ${p.tags.join(' ')}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
}

export function listSocialPosts(args: ListSocialPostsArgs) {
  const limit = args.limit ?? 20;
  const ALL = getSocialPosts();
  let results: SocialPost[] = ALL;

  if (args.topic) {
    const t = args.topic.toLowerCase();
    results = results.filter((p) => p.topic.toLowerCase().includes(t));
  }
  if (args.tag) {
    const t = args.tag.toLowerCase();
    results = results.filter((p) => p.tags.some((x) => x.toLowerCase().includes(t)));
  }
  if (args.country) {
    const c = args.country.toUpperCase();
    results = results.filter((p) => (p.country ?? '').toUpperCase() === c);
  }
  if (args.query) {
    const terms = args.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    results = results.filter((p) => matchesQuery(p, terms));
  }

  results = [...results].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

  return {
    posts: results.slice(0, limit),
    count: Math.min(results.length, limit),
    totalMatches: results.length,
    catalogSize: ALL.length,
    source: LINKEDIN_SOURCE,
    _meta: getSocialPostsMeta(),
    note:
      'HelloBooks.ai LinkedIn company-page posts, mirrored for agent discovery. ' +
      'Each post links to its LinkedIn permalink and, where set, the matching ' +
      'hellobooks.ai page (hellobooksUrl) and promoted blog article (articleId). ' +
      'New posts appear within ~1h of publication (see _meta.dataSource).',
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
 * Relevance score for a query against one post. Title/topic hits rank above
 * excerpt/tag hits. Returns 0 when nothing matches. A literal metadata match —
 * never a claim about what a post teaches.
 */
function score(p: SocialPost, needle: string): number {
  const q = needle.toLowerCase();
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  const title = p.title.toLowerCase();
  const topic = p.topic.toLowerCase();
  const excerpt = p.excerpt.toLowerCase();
  const tags = p.tags.map((t) => t.toLowerCase());

  let s = 0;
  if (title.includes(q)) s += 10;
  if (topic.includes(q)) s += 8;
  if (excerpt.includes(q)) s += 4;
  if (tags.some((t) => t.includes(q))) s += 4;
  for (const w of words) {
    if (title.includes(w)) s += 3;
    if (topic.includes(w)) s += 2;
    if (excerpt.includes(w)) s += 1;
    if (tags.some((t) => t.includes(w))) s += 1;
  }
  return s;
}

export function searchSocialPosts(args: SearchSocialPostsArgs) {
  let pool: SocialPost[] = getSocialPosts();
  if (args.topic) {
    const t = args.topic.toLowerCase();
    pool = pool.filter((p) => p.topic.toLowerCase().includes(t));
  }

  const ranked = pool
    .map((p) => ({ p, s: score(p, args.query) }))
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
      ranked.length === 0
        ? `No HelloBooks LinkedIn post matched "${args.query}".`
        : 'Ranked by literal metadata match (title/topic/excerpt/tags), not a claim about content.',
  };
}
