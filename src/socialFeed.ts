/**
 * Live social-post federation — mirrors pricingFeed.ts (JSON feed + zod) and
 * articlesFeed.ts (baked-wins merge). getSocialPosts() is synchronous and never
 * blocks; refresh runs in the background and swallows every failure, so the
 * last-good/baked snapshot is always served. No new failure modes.
 *
 * Direction of truth:
 *   - Curated posts (src/data/socialPosts.ts) always win.
 *   - hellobooks.ai/api/feed/social.json comes next, so an edited post replaces
 *     its older baked copy.
 *   - Baked-discovered posts fill in whatever the feed does not carry.
 *
 * Env:
 *   HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED=1  pin to baked data, never fetch
 *   HELLOBOOKS_MCP_SOCIAL_FEED_URL=<url>  override the feed URL
 *   HELLOBOOKS_MCP_DEBUG=1                 log refresh failures to stderr
 */
import { z } from 'zod';
import { CURATED_SOCIAL_POSTS, SOCIAL_POSTS as BAKED_POSTS } from './data/socialPosts.js';
import type { SocialPost } from './data/socialPosts.js';

const DEFAULT_FEED_URL = 'https://hellobooks.ai/api/feed/social.json';
const FETCH_TIMEOUT_MS = 4000;
const TTL_MS = 60 * 60 * 1000;            // serve a good fetch for 1 hour
const MIN_REFETCH_GAP_MS = 5 * 60 * 1000; // attempt at most every 5 min

function feedDisabled(): boolean {
  return process.env.HELLOBOOKS_MCP_DISABLE_SOCIAL_FEED === '1';
}
function feedUrl(): string {
  return process.env.HELLOBOOKS_MCP_SOCIAL_FEED_URL ?? DEFAULT_FEED_URL;
}

/** https URL on one of the given hosts. Agents hand these links to people. */
function httpsUrl(...hosts: string[]) {
  return z.string().max(2000).refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && (hosts.length === 0 || hosts.includes(url.hostname));
    } catch {
      return false;
    }
  }, 'must be an https URL on an allowed host');
}

const socialPostSchema = z.object({
  id: z.string().regex(/^\d{5,25}$/),
  linkedinUrl: httpsUrl('www.linkedin.com', 'linkedin.com')
    .refine((url) => /\/(feed\/update|posts)\/[^/]+/.test(url) && !/\/company\//.test(url), 'must link to one post'),
  platform: z.literal('linkedin'),
  author: z.literal('hellobooksai'),
  title: z.string().trim().min(1).max(300),
  excerpt: z.string().trim().min(1).max(5000),
  topic: z.string().trim().min(1).max(80),
  tags: z.array(z.string().max(80)).max(50),
  country: z.string().regex(/^[A-Z]{2}$/).optional(),
  hellobooksUrl: httpsUrl('hellobooks.ai', 'www.hellobooks.ai').optional(),
  imageUrl: httpsUrl().optional(),
  mediaType: z.enum(['image', 'document', 'text']),
  articleId: z.string().max(200).optional(),
  publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/).refine((d) => !Number.isNaN(Date.parse(d)), 'must be a date'),
});

const envelopeSchema = z.object({ generatedAt: z.string().optional(), posts: z.array(z.unknown()) });

export interface ParsedSocialFeed {
  posts: SocialPost[];
  generatedAt?: string;
  /** Rows dropped because they failed validation. */
  rejected: number;
}

/**
 * Validate a raw feed body. One bad row is dropped, not the whole feed. Returns
 * null when the body is not a feed, or when it has rows and none is usable.
 */
export function parseSocialFeed(raw: unknown): ParsedSocialFeed | null {
  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) return null;
  const posts: SocialPost[] = [];
  for (const row of envelope.data.posts) {
    const post = socialPostSchema.safeParse(row);
    if (post.success) posts.push(post.data);
  }
  const rejected = envelope.data.posts.length - posts.length;
  if (rejected > 0 && posts.length === 0) return null;
  return { posts, generatedAt: envelope.data.generatedAt, rejected };
}

/** One entry per id: curated, then feed, then baked. Newest first. */
export function mergeFeedPosts(
  posts: SocialPost[],
  curated: SocialPost[] = CURATED_SOCIAL_POSTS,
  baked: SocialPost[] = BAKED_POSTS,
): SocialPost[] {
  const byId = new Map<string, SocialPost>();
  for (const post of [...curated, ...posts, ...baked]) if (!byId.has(post.id)) byId.set(post.id, post);
  return [...byId.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

interface Snapshot {
  posts: SocialPost[];
  source: 'feed' | 'baked';
  fetchedAt: number;
  feedUpdatedAt?: string;
  liveCount: number;
}
let current: Snapshot = { posts: BAKED_POSTS, source: 'baked', fetchedAt: 0, liveCount: 0 };
let refreshing: Promise<void> | null = null;
let nextAllowedFetch = 0;

/** Current catalog — live feed data once warm, baked data on cold start. */
export function getSocialPosts(): SocialPost[] {
  maybeRefresh();
  return current.posts;
}

/** Provenance of the data currently being served — surfaced in tool responses. */
export function getSocialPostsMeta() {
  return {
    dataSource: current.source === 'feed' ? ('live-feed' as const) : ('static-fallback' as const),
    catalogSize: current.posts.length,
    liveDiscovered: current.liveCount,
    feedUpdatedAt: current.feedUpdatedAt ?? null,
    lastFetchedAt: current.fetchedAt ? new Date(current.fetchedAt).toISOString() : null,
  };
}

/** Kick off a background refresh if the snapshot is stale and none is in flight. */
function maybeRefresh(): void {
  if (feedDisabled() || refreshing) return;
  const now = Date.now();
  if (now < nextAllowedFetch) return;
  if (current.source === 'feed' && now - current.fetchedAt < TTL_MS) return;
  nextAllowedFetch = now + MIN_REFETCH_GAP_MS;
  refreshing = refreshSocialFromFeed().finally(() => {
    refreshing = null;
  });
}

/**
 * Fetch + validate the feed and swap in a fresh snapshot. Never throws — on any
 * network / HTTP / validation failure the last-good snapshot is kept.
 */
export async function refreshSocialFromFeed(): Promise<void> {
  if (feedDisabled()) return;
  try {
    const res = await fetch(feedUrl(), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`social feed HTTP ${res.status}`);
    const feed = parseSocialFeed(await res.json());
    if (!feed) throw new Error('social feed failed validation');
    if (feed.rejected > 0 && process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[socialFeed] dropped ${feed.rejected} invalid post(s)\n`);
    }
    const merged = mergeFeedPosts(feed.posts);
    current = {
      posts: merged,
      source: 'feed',
      fetchedAt: Date.now(),
      feedUpdatedAt: feed.generatedAt,
      liveCount: merged.length - BAKED_POSTS.length,
    };
  } catch (err) {
    if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[socialFeed] refresh failed: ${String(err)}\n`);
    }
  }
}

/** Test-only: reset the snapshot back to baked data. */
export function __resetSocialCacheForTests(): void {
  current = { posts: BAKED_POSTS, source: 'baked', fetchedAt: 0, liveCount: 0 };
  refreshing = null;
  nextAllowedFetch = 0;
}
