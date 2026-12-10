/**
 * Live pricing federation.
 *
 * Fetches hellobooks.ai/api/feed/pricing.json — the generated output of the
 * marketing site's canonical pricingConfig.ts — and overlays its prices and
 * feature bullets onto the baked plan / credit-pack catalog in src/data/plans.ts.
 *
 * Design — the baked catalog is the availability guarantee; the feed is an
 * opportunistic freshness overlay:
 *   - getPlans() / getCreditPacks() are SYNCHRONOUS and never block on the
 *     network. They return the current snapshot — baked on cold start, live
 *     once the first background refresh lands (typically within ~1s).
 *   - refreshPricingFromFeed() runs in the background; any failure is swallowed
 *     and the last-good snapshot (baked, or a previous feed copy) is kept.
 *   - maybeRefresh() throttles attempts so a flaky feed is never hammered.
 * This adds no new failure modes to the server.
 *
 * Env:
 *   HELLOBOOKS_MCP_DISABLE_PRICING_FEED=1  pin to baked data, never fetch
 *   HELLOBOOKS_MCP_PRICING_FEED_URL=<url>  override the feed URL
 *   HELLOBOOKS_MCP_DEBUG=1                 log refresh failures to stderr
 */

import { z } from 'zod';
import { PLANS as BAKED_PLANS, CREDIT_PACKS as BAKED_PACKS } from './data/plans.js';
import type { Plan, PlanPrice, CreditPack, PackPrice, CountryCode, CurrencyCode } from './data/plans.js';
import { PRICED_COUNTRY_CODES } from './data/supportedCountries.js';

const DEFAULT_FEED_URL = 'https://hellobooks.ai/api/feed/pricing.json';
const FETCH_TIMEOUT_MS = 4000;
const TTL_MS = 60 * 60 * 1000;            // serve a successful fetch for 1 hour
const MIN_REFETCH_GAP_MS = 5 * 60 * 1000; // attempt a refresh at most every 5 min

const COUNTRIES: CountryCode[] = [...PRICED_COUNTRY_CODES];

// The feed carries an ISO currency code; the MCP catalog also carries a symbol.
const CURRENCY_SYMBOL: Record<string, string> = {
  USD: '$', INR: '₹', CAD: 'C$', GBP: '£',
  AUD: 'A$', AED: 'AED ', SGD: 'S$', NZD: 'NZ$',
};

function feedDisabled(): boolean {
  return process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED === '1';
}

function feedUrl(): string {
  return process.env.HELLOBOOKS_MCP_PRICING_FEED_URL ?? DEFAULT_FEED_URL;
}

function symbolFor(currency: string): string {
  return CURRENCY_SYMBOL[currency] ?? currency;
}

// --- Feed schema — a malformed feed fails validation and triggers fallback ---

const feedTierSchema = z.object({
  id: z.string(),
  currency: z.string(),
  monthlyPrice: z.number(),
  annualPrice: z.number(),
  // The yearly LIST price before the site-wide yearly discount; 0 = that tier
  // is not discounted in that region. Optional so an older feed that omits it
  // falls back to the baked catalog rather than failing validation.
  anchorAnnualPrice: z.number().optional(),
  anchorMonthlyPrice: z.number(),
  // True when the tier is sold BILLED YEARLY ONLY, so monthlyPrice 0 means "no
  // monthly term", not "free". Optional: only the India-only Invoicing rung
  // carries it today, and an older feed that omits it falls back to baked.
  annualOnly: z.boolean().optional(),
  features: z.array(z.string()),
  // monthlyAiCredits is the per-month AI-credit allowance for paid plans
  // (-1 = unlimited); Free is null (one-time starting credits, never refill);
  // optional so a feed that omits it falls back to the baked catalog rather
  // than failing validation and freezing the snapshot. See feedToPlans below.
  limits: z.object({
    perClientPrice: z.number(),
    // null = no published number (Free, since 2026-09-28).
    monthlyAiCredits: z.number().nullable().optional(),
    // Annual ledger transaction cap. For Free/Starter this is separate from AI credits.
    lifetimeTransactionLimit: z.number().int().positive().optional(),
    annualTransactionLimit: z.number().int().positive().optional(),
  }).passthrough(),
});

const feedAddOnSchema = z.object({
  id: z.string(),
  currency: z.string(),
  price: z.number(),
  // Pack size in AI credits. Optional for the same fallback-safety reason.
  credits: z.number().optional(),
});

const feedRegionSchema = z.object({
  region: z.string(),
  tiers: z.array(feedTierSchema),
  addOns: z.array(feedAddOnSchema),
});

const feedSchema = z.object({
  tiers: z.array(feedTierSchema),
  addOns: z.array(feedAddOnSchema),
  regions: z.array(feedRegionSchema),
  updatedAt: z.string().optional(),
}).passthrough();

export type PricingFeed = z.infer<typeof feedSchema>;

/** Validate a raw feed body (exported for tests). */
export function parsePricingFeed(raw: unknown) {
  return feedSchema.safeParse(raw);
}

// --- Transform: overlay feed prices/features onto the baked catalog ----------

/**
 * Build the plan catalog from the feed. The baked plan structure (plan id,
 * name, tagline, signup URL) is kept; prices, feature bullets, and the
 * monthly AI-credit allowance are overlaid when the feed carries them.
 * Plans absent from the feed (Warehouse / Manufacturing add-on modules)
 * keep their baked values untouched.
 *
 * monthlyAiCredits is region-invariant, so the top-level tier is the
 * canonical source. ?? (not ||) keeps a feed-supplied 0 as an intentional
 * override; only undefined falls back to baked.
 */
export function feedToPlans(feed: PricingFeed): Plan[] {
  return BAKED_PLANS.map((baked) => {
    // The top-level `tiers` array carries only the rungs sold in every market,
    // so a tier priced in ONE market — Invoicing, India-only since 2026-12-09 —
    // appears under `regions` and nowhere else. Falling back to the first
    // region that sells it keeps such a tier on the live feed instead of
    // freezing it to baked data. Region tiers are identical in everything this
    // overlay reads from the top level (features, credits, caps) bar the price,
    // which is read per region below.
    const feedTier = feed.tiers.find((t) => t.id === baked.plan)
      ?? feed.regions.flatMap((r) => r.tiers).find((t) => t.id === baked.plan);
    if (!feedTier) return baked; // e.g. warehouse-addon / manufacturing-addon

    const prices: PlanPrice[] = [];
    const featuresByCountry: Partial<Record<CountryCode, string[]>> = {};
    for (const country of COUNTRIES) {
      const region = feed.regions.find((r) => r.region === country);
      const tier = region?.tiers.find((t) => t.id === baked.plan);
      const bakedPrice = baked.prices.find((p) => p.country === country);
      if (!tier) {
        // No feed entry for this tier in this region. Keep the baked price if
        // there is one; otherwise the tier is simply NOT SOLD here and the
        // country is omitted. (Starter and Scale are sold in all eight priced
        // regions today, India included since 2026-12-07, but that can change
        // per region and the feed is the authority on it.)
        //
        // This must NOT fall back to baked.prices[0]: that published the US
        // dollar amount under another country's code, in a currency that
        // country does not bill in. Its own baked row, or nothing, is the
        // honest answer and matches what pricesFor() bakes.
        if (bakedPrice) prices.push(bakedPrice);
        continue;
      }

      if (tier.features.length > 0) featuresByCountry[country] = tier.features;

      // `perClient` is vestigial after Web-Fire #514 — the retired
      // "$59.99/mo + $4.99/client" CPA SKU is gone and the field is no
      // longer populated. Kept optional in PlanPrice for back-compat.
      prices.push({
        country,
        currency: tier.currency as CurrencyCode,
        symbol: symbolFor(tier.currency),
        monthly: tier.monthlyPrice,
        annual: tier.annualPrice,
        // ?? (not ||) keeps a feed-supplied 0 — "not discounted here" — rather
        // than falling back to the baked list price and claiming a discount
        // the feed says is off.
        anchorAnnual: tier.anchorAnnualPrice ?? bakedPrice?.anchorAnnual ?? 0,
        anchorMonthly: tier.anchorMonthlyPrice,
      });
    }

    return {
      ...baked,
      prices,
      features: feedTier.features.length > 0 ? feedTier.features : baked.features,
      ...(Object.keys(featuresByCountry).length > 0 ? { featuresByCountry } : {}),
      // undefined falls back to baked; null is a deliberate "no number".
      monthlyAiCredits: feedTier.limits.monthlyAiCredits === undefined
        ? baked.monthlyAiCredits
        : feedTier.limits.monthlyAiCredits,
      lifetimeTransactionLimit: feedTier.limits.lifetimeTransactionLimit ?? baked.lifetimeTransactionLimit,
      annualTransactionLimit: feedTier.limits.annualTransactionLimit ?? baked.annualTransactionLimit,
      // Only ever turned ON by the feed: a feed that omits the flag must not
      // silently drop a baked annual-only marking and make a yearly-only rung
      // look like it has a free monthly term.
      ...(feedTier.annualOnly === undefined ? {} : { annualOnly: feedTier.annualOnly }),
      ...(feedTier.limits.monthlyAiCredits === null
        ? { aiCreditsNote: typeof feedTier.limits.aiCreditsNote === 'string' ? feedTier.limits.aiCreditsNote : baked.aiCreditsNote }
        : {}),
    };
  });
}

/**
 * Build the credit-pack catalog from the feed, overlaying per-region prices.
 * Pack credit counts are region-invariant, so the top-level addOns entry is
 * the canonical source; per-region addOns drive only the per-region price.
 */
export function feedToCreditPacks(feed: PricingFeed): CreditPack[] {
  return BAKED_PACKS.map((baked) => {
    const topLevelAddon = feed.addOns.find((a) => a.id === baked.id);
    const prices: PackPrice[] = COUNTRIES.map((country) => {
      const region = feed.regions.find((r) => r.region === country);
      const addon = region?.addOns.find((a) => a.id === baked.id);
      const bakedPrice = baked.prices.find((p) => p.country === country);
      if (!addon) return bakedPrice ?? baked.prices[0];
      return {
        country,
        currency: addon.currency as CurrencyCode,
        symbol: symbolFor(addon.currency),
        price: addon.price,
      };
    });
    return {
      ...baked,
      prices,
      credits: topLevelAddon?.credits ?? baked.credits,
    };
  });
}

// --- Snapshot cache + background refresh -------------------------------------

interface Snapshot {
  plans: Plan[];
  creditPacks: CreditPack[];
  source: 'feed' | 'baked';
  fetchedAt: number;
  feedUpdatedAt?: string;
}

let current: Snapshot = {
  plans: BAKED_PLANS,
  creditPacks: BAKED_PACKS,
  source: 'baked',
  fetchedAt: 0,
};
let refreshing: Promise<void> | null = null;
let nextAllowedFetch = 0;

/** Current plan catalog — live feed data once warm, baked data on cold start. */
export function getPlans(): Plan[] {
  maybeRefresh();
  return current.plans;
}

/** Current credit-pack catalog — live feed data once warm, baked on cold start. */
export function getCreditPacks(): CreditPack[] {
  maybeRefresh();
  return current.creditPacks;
}

/** Provenance of the data currently being served — surfaced in tool responses. */
export function getPricingMeta() {
  return {
    dataSource: current.source === 'feed' ? ('live-feed' as const) : ('static-fallback' as const),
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
  refreshing = refreshPricingFromFeed().finally(() => {
    refreshing = null;
  });
}

/**
 * Await live pricing before building something a customer will hear. Unlike
 * getPlans() this may block (up to the fetch timeout) — but only while the
 * snapshot is still the baked cold-start copy, and at most once per throttle
 * window, so a dead feed costs one timeout and then serves baked data.
 */
export async function ensurePricingWarm(): Promise<void> {
  if (feedDisabled() || current.source === 'feed') {
    maybeRefresh();
    return;
  }
  if (refreshing) {
    await refreshing;
    return;
  }
  if (Date.now() < nextAllowedFetch) return;
  nextAllowedFetch = Date.now() + MIN_REFETCH_GAP_MS;
  refreshing = refreshPricingFromFeed().finally(() => {
    refreshing = null;
  });
  await refreshing;
}

/**
 * Fetch + validate the feed and swap in a fresh snapshot. Never throws — on any
 * network / HTTP / validation failure the last-good snapshot is kept.
 */
export async function refreshPricingFromFeed(): Promise<void> {
  if (feedDisabled()) return;
  try {
    const res = await fetch(feedUrl(), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`pricing feed HTTP ${res.status}`);
    const feed = feedSchema.parse(await res.json());
    current = {
      plans: feedToPlans(feed),
      creditPacks: feedToCreditPacks(feed),
      source: 'feed',
      fetchedAt: Date.now(),
      feedUpdatedAt: feed.updatedAt,
    };
  } catch (err) {
    // Keep the last-good snapshot. maybeRefresh()'s nextAllowedFetch throttle
    // prevents hammering the feed on repeated failures.
    if (process.env.HELLOBOOKS_MCP_DEBUG === '1') {
      process.stderr.write(`[pricingFeed] refresh failed: ${String(err)}\n`);
    }
  }
}

/** Test-only: reset the snapshot back to baked data. */
export function __resetPricingCacheForTests(): void {
  current = { plans: BAKED_PLANS, creditPacks: BAKED_PACKS, source: 'baked', fetchedAt: 0 };
  refreshing = null;
  nextAllowedFetch = 0;
}
