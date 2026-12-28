/**
 * Live HSN/SAC federation — overlays hellobooks.ai/data/hsn.json onto the baked
 * catalog so new codes or rate changes appear without a rebuild, commit or
 * deploy.
 *
 * Same opportunistic-refresh design as pricingFeed.ts / articlesFeed.ts:
 *   - getHsnCatalog() is SYNCHRONOUS and never blocks on the network — baked on
 *     cold start, live once the first background refresh lands.
 *   - refreshHsnFromFeed() runs in the background; any failure is swallowed and
 *     the last-good (baked) snapshot is kept. No new failure modes.
 *   - maybeRefresh() throttles so a flaky feed is never hammered.
 *
 * Env:
 *   HELLOBOOKS_MCP_DISABLE_HSN_FEED=1  pin to baked data, never fetch
 *   HELLOBOOKS_MCP_HSN_FEED_URL=<url>  override the feed URL
 *   HELLOBOOKS_MCP_DEBUG=1             log refresh failures to stderr
 */
import { HSN_CATALOG as BAKED, hsnToCatalog } from './data/hsnCodes.js';
import type { HsnCatalog, RawHsn } from './data/hsnCodes.js';

const DEFAULT_FEED_URL = 'https://hellobooks.ai/data/hsn.json';
const FETCH_TIMEOUT_MS = 4000;
const TTL_MS = 60 * 60 * 1000; // serve a successful fetch for 1 hour
const MIN_REFETCH_GAP_MS = 5 * 60 * 1000; // attempt a refresh at most every 5 min

function feedDisabled(): boolean {
  return process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED === '1';
}

function feedUrl(): string {
  return process.env.HELLOBOOKS_MCP_HSN_FEED_URL ?? DEFAULT_FEED_URL;
}

interface Snapshot {
  catalog: HsnCatalog;
  source: 'live' | 'baked';
  fetchedAt: number;
}

let current: Snapshot = { catalog: BAKED, source: 'baked', fetchedAt: 0 };
let refreshing: Promise<void> | null = null;
let nextAllowedFetch = 0;

/** Current HSN/SAC catalog — live once warm, baked on cold start. */
export function getHsnCatalog(): HsnCatalog {
  maybeRefresh();
  return current.catalog;
}

/** Provenance of the data being served — surfaced in tool responses. */
export function getHsnMeta() {
  return {
    dataSource: current.source === 'live' ? ('live' as const) : ('static-fallback' as const),
    catalogSize: current.catalog.codes.length,
    version: current.catalog.version,
    lastFetchedAt: current.fetchedAt ? new Date(current.fetchedAt).toISOString() : null,
  };
}

function maybeRefresh(): void {
  if (feedDisabled() || refreshing) return;
  const now = Date.now();
  if (now < nextAllowedFetch) return;
  if (current.source === 'live' && now - current.fetchedAt < TTL_MS) return;
  nextAllowedFetch = now + MIN_REFETCH_GAP_MS;
  refreshing = refreshHsnFromFeed().finally(() => {
    refreshing = null;
  });
}

/**
 * Fetch the feed and swap in a fresh snapshot. Never throws — on any
 * network / HTTP / parse failure the last-good snapshot is kept.
 */
export async function refreshHsnFromFeed(): Promise<void> {
  if (feedDisabled()) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(feedUrl(), {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return;
    const raw = (await res.json()) as RawHsn;
    if (!raw || !Array.isArray(raw.items) || !Array.isArray(raw.sac)) return;
    const catalog = hsnToCatalog(raw);
    // A truncated or reshaped feed must not displace the baked set.
    if (catalog.codes.length < BAKED.codes.length / 2) return;
    if (typeof catalog.version !== 'string') catalog.version = 'unknown';
    if (typeof catalog.note !== 'string' || !catalog.note) catalog.note = BAKED.note;
    current = { catalog, source: 'live', fetchedAt: Date.now() };
  } catch (err) {
    if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[hsnFeed] refresh failed: ${String(err)}\n`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Test-only: reset the snapshot back to baked data. */
export function __resetHsnCacheForTests(): void {
  current = { catalog: BAKED, source: 'baked', fetchedAt: 0 };
  refreshing = null;
  nextAllowedFetch = 0;
}
