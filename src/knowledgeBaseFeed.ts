/**
 * Live knowledge-base federation — fetches hellobooks.ai/api/feed/knowledge-base.json
 * so docs guides + help articles (and their per-heading retrieval passages)
 * stay fresh without a rebuild.
 *
 * Direction of truth, same opportunistic design as pricingFeed.ts:
 *   - The baked articles in src/data/knowledgeBase.ts are the availability
 *     guarantee (always present; used for article-level search offline).
 *   - The feed is the freshness + depth overlay: on a successful fetch it
 *     replaces articles AND adds the 400+ text passages that power precise
 *     answers. getKbArticles()/getKbPassages() are SYNCHRONOUS and never block.
 *   - refreshKbFromFeed() runs in the background; any failure is swallowed and
 *     the last-good snapshot is kept (baked articles, no passages).
 *
 * Env:
 *   HELLOBOOKS_MCP_DISABLE_KB_FEED=1   pin to baked data, never fetch
 *   HELLOBOOKS_MCP_KB_FEED_URL=<url>   override the feed URL
 *   HELLOBOOKS_MCP_DEBUG=1             log refresh failures to stderr
 */
import {
  KB_ARTICLES as BAKED_ARTICLES,
  KB_PASSAGES as BAKED_PASSAGES,
  KB_INFO as BAKED_INFO,
} from './data/knowledgeBase.js';
import type { KbArticle, KbPassage, KbInfo } from './data/knowledgeBase.js';

const DEFAULT_FEED_URL = 'https://hellobooks.ai/api/feed/knowledge-base.json';
const FETCH_TIMEOUT_MS = 6000; // the KB feed is ~750 KB
const TTL_MS = 60 * 60 * 1000;
const MIN_REFETCH_GAP_MS = 5 * 60 * 1000;

function feedDisabled(): boolean {
  return process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED === '1';
}

function feedUrl(): string {
  return process.env.HELLOBOOKS_MCP_KB_FEED_URL ?? DEFAULT_FEED_URL;
}

interface Snapshot {
  articles: KbArticle[];
  passages: KbPassage[];
  info: KbInfo;
  source: 'live' | 'baked';
  fetchedAt: number;
}

let current: Snapshot = {
  articles: BAKED_ARTICLES,
  passages: BAKED_PASSAGES,
  info: BAKED_INFO,
  source: 'baked',
  fetchedAt: 0,
};
let refreshing: Promise<void> | null = null;
let nextAllowedFetch = 0;

export function getKbArticles(): KbArticle[] {
  maybeRefresh();
  return current.articles;
}

export function getKbPassages(): KbPassage[] {
  maybeRefresh();
  return current.passages;
}

export function getKbInfo(): KbInfo {
  maybeRefresh();
  return current.info;
}

export function getKbMeta() {
  return {
    dataSource: current.source === 'live' ? ('live' as const) : ('static-fallback' as const),
    articleCount: current.articles.length,
    passageCount: current.passages.length,
    revision: current.info.revision,
    lastFetchedAt: current.fetchedAt ? new Date(current.fetchedAt).toISOString() : null,
  };
}

function maybeRefresh(): void {
  if (feedDisabled() || refreshing) return;
  const now = Date.now();
  if (now < nextAllowedFetch) return;
  if (current.source === 'live' && now - current.fetchedAt < TTL_MS) return;
  nextAllowedFetch = now + MIN_REFETCH_GAP_MS;
  refreshing = refreshKbFromFeed().finally(() => {
    refreshing = null;
  });
}

interface KbFeedShape {
  revision?: string | number;
  canonicalRoot?: string;
  supportEmail?: string;
  answerPolicy?: string;
  articles?: KbArticle[];
  passages?: KbPassage[];
}

const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/**
 * Keep only usable rows. `search` and `fetch` index every article, so a single
 * row missing its keywords must not be able to take both tools down.
 */
function cleanArticles(rows: KbArticle[]): KbArticle[] {
  return rows
    .filter((a) => a && isText(a.slug) && isText(a.title) && isText(a.url))
    .map((a) => ({
      ...a,
      summary: a.summary ?? '',
      category: a.category ?? '',
      keywords: Array.isArray(a.keywords) ? a.keywords : [],
    }));
}

function cleanPassages(rows: unknown): KbPassage[] {
  if (!Array.isArray(rows)) return [];
  return (rows as KbPassage[])
    .filter((p) => p && isText(p.slug) && isText(p.text))
    .map((p) => ({ ...p, title: p.title ?? '', heading: p.heading ?? '' }));
}

/** Fetch the KB feed and swap in a fresh snapshot. Never throws. */
export async function refreshKbFromFeed(): Promise<void> {
  if (feedDisabled()) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(feedUrl(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const body = (await res.json()) as KbFeedShape;
    if (!Array.isArray(body.articles)) return; // malformed — keep last-good
    const articles = cleanArticles(body.articles);
    if (articles.length === 0) return; // nothing usable — keep last-good
    current = {
      articles,
      passages: cleanPassages(body.passages),
      info: {
        revision: String(body.revision ?? BAKED_INFO.revision),
        canonicalRoot: body.canonicalRoot ?? BAKED_INFO.canonicalRoot,
        supportEmail: body.supportEmail ?? BAKED_INFO.supportEmail,
        answerPolicy: body.answerPolicy ?? BAKED_INFO.answerPolicy,
      },
      source: 'live',
      fetchedAt: Date.now(),
    };
  } catch (err) {
    if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[knowledgeBaseFeed] refresh failed: ${String(err)}\n`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Test-only: reset the snapshot back to baked data. */
export function __resetKbCacheForTests(): void {
  current = {
    articles: BAKED_ARTICLES,
    passages: BAKED_PASSAGES,
    info: BAKED_INFO,
    source: 'baked',
    fetchedAt: 0,
  };
  refreshing = null;
  nextAllowedFetch = 0;
}
