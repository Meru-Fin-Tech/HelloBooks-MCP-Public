/**
 * Plan catalog — mirrored from the marketing-site source-of-truth at
 *   Web-Fire-hellobooks.ai/src/lib/pricingConfig.ts
 *
 * Public-only data: tier names, prices, currencies, feature bullets shown on
 * the public /pricing page. Never includes customer usage, billing, account ID.
 *
 * Federation note: once the marketing site exposes /api/public/pricing,
 * switch this module to fetch + cache from that endpoint and drop the static copy.
 */

export type CountryCode = 'IN' | 'US' | 'CA' | 'GB' | 'AU' | 'AE' | 'SG' | 'NZ';
export type CurrencyCode = 'INR' | 'USD' | 'CAD' | 'GBP' | 'AUD' | 'AED' | 'SGD' | 'NZD';
export type PlanType =
  | 'free' | 'starter' | 'invoicing' | 'pro' | 'business' | 'scale' | 'cpa'
  | 'warehouse-addon' | 'manufacturing-addon';

export interface PlanPrice {
  /**
   * ISO country code for the quoted request. Normally one of the 8 priced
   * regions. For supported countries without local pricing, tools may clone the
   * USD/default price under the requested country and set `pricingCountry`.
   */
  country: string;
  currency: CurrencyCode | string;
  symbol: string;
  monthly: number;
  /**
   * Total billed per year, AFTER the site-wide yearly discount. This is what
   * checkout charges for annual billing — quote it, not `anchorAnnual`.
   */
  annual: number;
  /**
   * The yearly LIST price, before the site-wide yearly discount
   * (ANNUAL_DISCOUNT_PCT). 0 = this tier is not discounted in this region, so
   * there is no "was" price to quote. Always compare it against `annual`
   * before presenting it: equal values mean no discount is running.
   */
  anchorAnnual: number;
  anchorMonthly: number; // 0 = no strikethrough price
  pricingCountry?: CountryCode;
  billingNote?: string;
  /**
   * Vestigial. Previously carried the per-client price for the retired
   * "$59.99/mo + $4.99/client" CPA SKU. Web-Fire #514 (2026-06-12)
   * converted the `cpa` id to the free Partner Program with no per-client
   * fee; the field is kept optional so older callers stay valid but is
   * no longer populated.
   */
  perClient?: number;
}

export interface Plan {
  plan: PlanType;
  name: string;
  tagline: string;
  // Monthly allowance for PAID plans (-1 = unlimited). Free's credits are a
  // one-time starting allowance that never refills (decision 2026-09-30), so
  // Free is null, which publishes no number (HelloBooks
  // decision 2026-09-28: "free AI credits included"; upgrade for more — 2026-09-29: packs are paid-plan only).
  monthlyAiCredits: number | null;
  /** Human wording for plans whose AI allowance has no published number. */
  aiCreditsNote?: string;
  /** Annual ledger transaction cap; absent means this catalog does not publish a cap. */
  /** Lifetime ledger transaction cap (Free plan: 200 in total, never resets). */
  lifetimeTransactionLimit?: number;
  /** Annual ledger transaction cap. No current plan publishes one (Starter is unlimited since 2026-11-27); kept optional for older feeds. */
  annualTransactionLimit?: number;
  /**
   * True when the plan is sold BILLED YEARLY ONLY, so its `monthly` price of 0
   * means "no monthly term", never "free every month". Only the India-only
   * Invoicing rung is annual-only today. Absent => the plan has both cadences.
   */
  annualOnly?: boolean;
  features: string[];
  /**
   * Region-specific feature bullets from the live feed, keyed by priced
   * country. India's Free card leads with GST filing and its Pro card carries
   * GSTR-9 / e-invoicing / Tally; `features` is the region-neutral list.
   * Absent on the baked catalog.
   */
  featuresByCountry?: Partial<Record<CountryCode, string[]>>;
  prices: PlanPrice[];
  publicSignupUrl: string;
}

export const FREE_AI_CREDITS_NOTE =
  "Free AI credits included to get started; Free is capped at up to 200 transactions in total (the count doesn't reset each year). Upgrade to Pro or Business for more transaction volume and more AI.";

export const FREE_TRANSACTION_LIMIT = 200;
/** @deprecated Kept for back-compat; Free is a lifetime total, not annual. Use FREE_TRANSACTION_LIMIT. */
export const FREE_ANNUAL_TRANSACTION_LIMIT = FREE_TRANSACTION_LIMIT;

/**
 * HOW THE FREE PLAN'S 200 IS MADE UP (Web-Fire pricingConfig.ts
 * FREE_DOCUMENT_LIMITS, owner 2026-12-08).
 *
 * The 200 is NOT one pooled bucket a visitor can spend however they like: each
 * document type carries its own cap and the caps add up to
 * FREE_TRANSACTION_LIMIT. Someone who only raises invoices stops at 25 with
 * 175 of the allowance untouchable, so an agent that quotes "200 transactions"
 * on its own OVERSTATES what Free does for a single-document-type business.
 * Wherever the cap is explained rather than merely named, publish this table.
 *
 * Display figures; enforcement is Auth-V3's (Limits.TransactionsLifetime).
 * `freeDocumentLimitsSum()` is asserted against FREE_TRANSACTION_LIMIT in the
 * test suite, so the two cannot drift apart silently.
 */
export const FREE_DOCUMENT_LIMITS: readonly { id: string; label: string; limit: number }[] = [
  { id: 'invoices', label: 'Invoices', limit: 25 },
  { id: 'bills', label: 'Bills', limit: 25 },
  { id: 'quotations', label: 'Quotations', limit: 25 },
  { id: 'purchase-orders', label: 'Purchase Orders', limit: 25 },
  { id: 'delivery-challans', label: 'Delivery Challans', limit: 25 },
  { id: 'sales-orders', label: 'Sales Orders', limit: 25 },
  { id: 'bank-transactions', label: 'Bank Transactions', limit: 50 },
];

/** The Free document caps added up. Must equal FREE_TRANSACTION_LIMIT. */
export function freeDocumentLimitsSum(): number {
  return FREE_DOCUMENT_LIMITS.reduce((n, row) => n + row.limit, 0);
}

// The per-document-type cap table, one bullet each (Web-Fire 2026-12-08).
// Written out rather than summarised because the six 25s are NOT
// interchangeable — see FREE_DOCUMENT_LIMITS. Derived from that table so the
// bullets and the numbers cannot disagree.
const FREE_DOCUMENT_LIMIT_BULLETS = FREE_DOCUMENT_LIMITS.map(
  (row) => `${row.limit} ${row.label.toLowerCase()}`,
);

const FREE_FEATURES = [
  '2 users · 1 live bank feed',
  'Up to 200 transactions in total, capped per document type:',
  'Free AI credits to get started',
  ...FREE_DOCUMENT_LIMIT_BULLETS,
  'Unlimited email payment reminders',
  '10 WhatsApp sends (one-time allowance)',
  'AP/AR aging · P&L · Balance Sheet · Cash Flow',
  'Full mobile app (iOS & Android)',
  '"Powered by HelloBooks" badge on invoices',
];

// Starter — the rung between Free and Pro (Web-Fire five-rung ladder, founder
// decision 2026-09-02). Entities 1; it does NOT carry multi-currency,
// multi-entity or API access, all of which stay Pro/Business.
// Updated 2026-11-27 from Web-Fire pricingConfig.ts: Starter transactions are
// UNLIMITED (Auth-V3 STARTER TransactionsLifetime: null). The old "200 per
// year" line understated the plan. Only what Starter ADDS to Free is listed.
// Updated 2026-12-09 from the live feed: users are UNLIMITED on Starter (the
// old "Up to 5 users" line was stale), and advanced inventory moved DOWN from
// Business to Starter. Starter includes ONE company — see INCLUDED_COMPANIES.
const STARTER_FEATURES = [
  'Everything in Free, plus:',
  'Unlimited transactions',
  'Unlimited users',
  '3 bank connections',
  'AI auto-categorization (95%+ accuracy)',
  'Recurring invoices',
  'Advanced inventory: lot/batch + multi-warehouse allocations',
  'Export to Excel',
];

// Scale — the top rung, for groups running manufacturing / warehouse depth.
const SCALE_FEATURES = [
  'Everything in Business, plus:',
  'Manufacturing: BOM, work orders, MRP & job work',
  'Warehouse depth: bins, waves, cross-dock & cycle counts',
  'Lot, batch & serial traceability with FEFO picking',
  'Multi-country statutory filing & consolidation across subscribed entities',
  'Higher API rate limits',
  'Custom development — see below',
  'Named implementation lead',
];

// Pro now builds on Starter. API access and multi-entity moved to Business, and
// GST filing / Tally are India-only bullets (see INDIA_* below) — a US card must
// not advertise GST. Mirrors Web-Fire pricingConfig.ts (2026-11-27).
const PRO_FEATURES = [
  'Everything in Starter, plus:',
  'Unlimited bank connections',
  // Users are unlimited from Starter up since 2026-12-09, so Pro's own line is
  // the roles, not the seat count.
  'Roles & permissions for every user',
  'AI Analysis & Comparative View on every report',
  'Recurring invoices, bills & approvals',
  'Multi-currency with auto FX',
  'Remove "Powered by" badge',
  'Priority email support',
];

// Advanced inventory moved DOWN to Starter on 2026-12-09, so it is no longer
// one of Business's own adds.
const BUSINESS_FEATURES = [
  'Everything in Pro, plus:',
  'Cohort, retention & CFO analytics',
  'Audit log + advanced role-based access',
  'Sandbox environment',
  'Multi-entity management across subscribed entities',
  'API access',
  'Dedicated success manager',
];

// Regions without a live bank-feed provider (Auth-V3 bankFeedProvider: only
// US, GB, CA + the Plaid EU set have feeds). They run on bank statement import.
const FREE_USERS_FEED_LINE = '2 users · 1 live bank feed';
const BANK_FEED_LINE = /bank (feed|connection)/i;
const FEED_REGIONS: ReadonlySet<string> = new Set(['US', 'CA', 'GB']);
function withoutFeedClaims(country: string, features: string[]): string[] {
  if (FEED_REGIONS.has(country)) return features;
  return features
    .map((f) => (f === FREE_USERS_FEED_LINE ? '2 users · bank statement import with AI matching' : f))
    .filter((f) => !BANK_FEED_LINE.test(f));
}

// India's Free card leads with GST filing; Tally is included on Free.
const INDIA_FREE_FEATURES = [
  'Unlimited GST filing — GSTR-1 & GSTR-3B',
  'GSTR-2B reconciliation with ITC tracking',
  '2 users · 1 GSTIN',
  'Up to 200 transactions in total, capped per document type:',
  'Free AI credits to get started',
  ...FREE_DOCUMENT_LIMIT_BULLETS,
  'Tally sync',
  'AP/AR aging · P&L · Balance Sheet · Cash Flow',
  'Full mobile app (iOS & Android)',
  'Robust email support',
  '"Powered by HelloBooks" badge on invoices',
];

// INDIA SELLS STARTER SINCE 2026-12-07 (Web-Fire v13, founder-approved
// "HelloBooks India Pricing vs Hisab Kitab" workbook of 6 Dec 2026). It is the
// Most Popular rung in India. India's Starter card carries its own adds — the
// e-invoice / e-way-bill and WhatsApp allowances are India-only, and there is
// no bank-feed line because India has no bank feeds.
const INDIA_STARTER_FEATURES = [
  'Everything in Free, plus:',
  'Unlimited transactions',
  'Unlimited users · 1 company',
  'AI auto-categorization (95%+ accuracy)',
  'Recurring invoices',
  'Advanced inventory: lot/batch + multi-warehouse allocations',
  '500 e-invoices & e-way bills a year',
  '250 WhatsApp invoices & reminders a year',
  'Export to Excel',
  'Remove "Powered by" badge',
];

// India's Pro now builds on India's Starter (it did point at Free, back when
// India had no Starter rung — do not restore that wording without checking
// REGIONS below, which prices Starter in India).
const INDIA_PRO_FEATURES = [
  'Everything in Starter, plus:',
  'Roles & permissions for every user',
  'AI Analysis & Comparative View on every report',
  'Recurring invoices, bills & approvals',
  'GSTR-9 generated ready to file + IRN e-invoicing',
  'Every GSTIN of one legal entity',
  'WhatsApp support',
  'Multi-currency with auto FX',
  'Remove "Powered by" badge',
  'Priority email support',
];

// Each market's own tax job, listed on Free (every paid rung inherits it).
const LOCAL_TAX_LINES: Partial<Record<CountryCode, string[]>> = {
  US: ['Multi-state sales tax with nexus alerts', '1099 contractor tracking + 1099-NEC/MISC prep'],
  GB: ['MTD-ready VAT return preparation (HMRC filing coming soon)', 'CIS deductions + CIS300 return filed to HMRC'],
  CA: ['GST/HST, PST & QST tracked per line', 'GST/HST and T4 return preparation'],
  AU: ['BAS GST return preparation with Simpler BAS codes'],
  AE: ['5% VAT with FTA-compliant tax invoices', '9% Corporate Tax computation'],
};

// US-only free services (decision 2026-10-09): free customization on every
// subscription; free onboarding support from Pro up.
const FREE_ONBOARDING_BULLET = 'Free onboarding support';
const FREE_CUSTOMIZATION_BULLET = 'Free customization — email us your requirements';

function freeFor(country: CountryCode): string[] {
  if (country === 'IN') return withoutFeedClaims('IN', INDIA_FREE_FEATURES);
  const base = withoutFeedClaims(country, FREE_FEATURES);
  return [base[0], ...(LOCAL_TAX_LINES[country] ?? []), ...base.slice(1)];
}

/** Region-specific bullets, keyed by priced country, for one plan. */
function featuresByCountryFor(
  plan: 'free' | 'starter' | 'pro' | 'business' | 'scale',
  base: string[],
): Partial<Record<CountryCode, string[]>> {
  const out: Partial<Record<CountryCode, string[]>> = {};
  for (const r of REGIONS) {
    let f: string[];
    if (plan === 'free') f = freeFor(r.country);
    else if (plan === 'starter' && r.country === 'IN') f = withoutFeedClaims('IN', INDIA_STARTER_FEATURES);
    else if (plan === 'pro' && r.country === 'IN') f = withoutFeedClaims('IN', INDIA_PRO_FEATURES);
    else f = withoutFeedClaims(r.country, base);
    if (r.country === 'US') {
      const onboarding = plan === 'pro' || plan === 'business' || plan === 'scale';
      f = [...f, ...(onboarding ? [FREE_ONBOARDING_BULLET] : []), FREE_CUSTOMIZATION_BULLET];
    }
    out[r.country] = f;
  }
  return out;
}

// Partner Program — `cpa` plan id (kept for federation contract; see Web-Fire
// pricingConfig.ts v3 / PR #514, 2026-06-12). Free to join. Partners resell
// standard Pro/Business plans to their clients and earn a wholesale discount
// that grows with status (Bronze 5% → Platinum 20%). Partner Points: Pro
// client = 1 pt / Business client = 4 pts per month active. The retired
// "$59.99/mo + $4.99/client + 10% commission" SKU is gone everywhere.
const CPA_FEATURES = [
  'Free to join · no upfront fee',
  'Resell standard Pro & Business plans to your clients',
  'Earn wholesale discount as you grow: Bronze 5% → Platinum 20%',
  'Partner Points: Pro client = 1 pt · Business client = 4 pts',
  'Unlimited clients, one practice dashboard',
  'HelloBooks Certified Advisor badge',
  'Free directory listing at hellobooks.ai/find-an-accountant',
  'Bulk AI operations across clients',
  'Direct line to the founder',
];

const WAREHOUSE_ADDON_FEATURES = [
  'Multi-warehouse with bins & zones',
  'Goods receipt notes + put-away rules',
  'Cross-docking',
  'Mobile warehouse + barcode scan (iOS/Android)',
  'RMA & returns management',
  'Allocation & reservation against open orders',
  '3PL integration (beta)',
];

const MANUFACTURING_ADDON_FEATURES = [
  'Multi-level Bill of Materials with versioning',
  'Work orders with WAC valuation of finished goods',
  'Shop floor tracking (operator clock-in, stations)',
  'Quality control checkpoints (receive + completion)',
  'Subcontracting with component send / FG receive',
  'By-product & co-product output tracking',
  'Production planning (beta) / MRP (planned)',
];

/**
 * INVOICING — the India-only billing rung at ₹1,199 a year (owner, 2026-12-09).
 *
 * WHY IT EXISTS: Zoho sells invoicing as its own product line. Zoho Invoice is
 * free but capped at 500 invoices a year, 2 users and 3 projects; past that,
 * Zoho Billing Standard is $50/mo per organisation ($39/mo billed yearly) for
 * 3 users (zoho.com/in/billing/pricing, read by Web-Fire 2026-12-09). This rung
 * answers that on price, billed yearly only.
 *
 * 🔴 THE TWELVE LINES ARE THE OWNER'S OWN LIST, given verbatim on 2026-12-10
 * and published AS GIVEN on the live pricing page. Web-Fire records that FOUR
 * of them — projects & timesheets, the self-service customer portal, custom
 * domains and progress invoicing — are not backed by anything in that repo or
 * in its capability catalog. They are mirrored here because this catalog's job
 * is to say what the site sells, and an agent must not quietly publish a
 * shorter list than the page; but do not extend them, and do not read them as
 * a capability claim this catalog can vouch for.
 *
 * 🔴 NOT CLAIMED, and must not be added without the capability being live:
 * subscription / recurring-plan billing, dunning, proration, usage-based or
 * metered billing, hosted payment pages, and revenue recognition.
 */
const INDIA_INVOICING_FEATURES = [
  'Create unlimited quotes and GST-compliant invoices',
  'Customize for local languages and tax laws',
  'Multi-user access for up to 3 users',
  'Handle multi-currency transactions',
  'Set up automated payment reminders',
  'Manage projects & timesheets',
  'Enable self-service customer portal',
  'Customize your transaction templates',
  'Use custom domains',
  'Customize business workflows',
  'Generate detailed GST reports',
  'Progress invoicing',
];

interface RegionConfig {
  country: CountryCode;
  currency: CurrencyCode;
  symbol: string;
  /**
   * Starter and Scale are sold in ALL EIGHT priced regions — India included
   * since 2026-12-07 (Web-Fire v13). `undefined` means "not sold in this
   * region" — Web-Fire's buildPlans() expresses the same thing as
   * `available: Boolean(cfg.starter)`. Do NOT invent a local price to fill a
   * gap; that is a pricing decision, not a data fix.
   *
   * `annual` is always the DISCOUNTED yearly charge and `listAnnual` the price
   * it was taken off (absent = not discounted). Starter carries no `listAnnual`
   * anywhere: its yearly offer is earned at a company count the buyer chooses,
   * so no static figure may claim it. See ANNUAL_DISCOUNT_PCT.
   */
  starter?: { monthly: number; annual: number };
  /**
   * INVOICING — the billing rung, INDIA ONLY (owner, 2026-12-09). Off the
   * ladder on purpose: it is a standalone product for someone whose job is
   * raising invoices, not keeping books, so Web-Fire keeps it out of
   * PLAN_LADDER and out of the comparison table, and this catalog keeps it out
   * of compare_plans / recommend_plan / estimate_annual_cost for the same
   * reason. `monthly` is absent because the rung is sold BILLED YEARLY ONLY;
   * `undefined` here means the region does not sell it at all.
   */
  invoicing?: { annual: number; monthly?: number };
  pro: { monthly: number; annual: number; listAnnual?: number; anchor: number };
  business: { monthly: number; annual: number; listAnnual?: number; anchor: number };
  scale?: { monthly: number; annual: number; listAnnual?: number };
  /**
   * Partner Program is free to join globally; the cpa fields are zeroed but
   * retained so the federation contract (feed publishes a `cpa` tier) stays
   * intact. perClient was the retired flat-SKU per-client fee — now 0.
   */
  cpa: { monthly: number; annual: number; perClient: number };
  // One-time pay-as-you-go AI credit top-up packs (Doc 19 v3, 2026-06-12).
  packs: { boost: number; power: number; mega: number; ultra: number };
  /**
   * Currency the one-time credit packs are sold in, when it differs from the
   * region's plan currency. CA/AU/AE bill plans in their own currency but their
   * credit packs stay on the USD rail (Web-Fire pricingConfig.ts `packCurrency`),
   * so packs publish US$ while plans publish C$/A$/AED. Absent => packs use the
   * region's own currency (US and IN -- every other priced market bills its
   * plans locally and its packs in USD).
   */
  packCurrency?: { currency: CurrencyCode; symbol: string };
}

// Mirrored from Web-Fire-hellobooks.ai/src/lib/pricingConfig.ts.
// v3 (Web-Fire #514, 2026-06-12): Business re-introduced as 4th tier;
// CPA SKU converted to free Partner Program (the retired $59.99/mo +
// $4.99/client + 10% commission flat SKU is gone). Business sits at ~4× Pro
// to mirror Partner Points math (Pro client = 1 pt / Business client = 4 pts).
//
// v4 (Web-Fire #672, 2026-07-30): every region EXCEPT India repriced to 2× —
// the old strikethrough anchor becomes the real price — and the permanent
// anchor is removed (anchor: 0 = don't show a "was" price). Annual is now
// 10× monthly (2 months free), replacing the old ~17%-off pattern.
// US Pro $9.99 → $20, US Business $39.99 → $80.
//
// INDIA IS DELIBERATELY UNCHANGED (₹499 Pro / ₹1,999 Business, anchors intact)
// per founder decision 2026-07-29. Do not "tidy" the IN row into line with the
// others — an India reprice must be its own change.
//
// Credit packs are NOT part of the v4 reprice and are unchanged.
// v12 (Web-Fire 2026-11-23, #1370): CA, GB, AU, AE, SG and NZ moved onto the US
// five-tier ladder IN USD. Auth-V3 has no PricingByCountry override for them, so
// checkout always debited the US USD list; the old C$22.99 / £14.99 / A$30 /
// AED 65 / S$26 / NZ$32 figures were never charged. They now show (and are
// charged) exactly the US list. A local-currency list for ~236 countries exists
// on the site (#1395, localPriceLists.ts) but every `billingLive` switch is OFF,
// so it is NOT published here.
//
// v14 (Web-Fire 2026-11-27 -> 2026-12-03): the local-currency rail went LIVE for
// three of those markets, so they LEAVE the USD ladder and publish their own
// currency again -- now billing-backed (Stripe currency_options /
// PricingByCountry, billingParity BILLING_BACKED_REGIONS), not the 2026-09 drift
// where a local figure was shown but a USD figure charged:
//   AU  A$  Starter 15 / Pro 30 / Business 50 / Scale 125 (annual 10x)
//   CA  C$  Starter 15 / Pro 30 / Business 45 / Scale 180 (annual 10x)
//   AE  AED Starter 40 / Pro 75 / Business 95 / Scale 205 (annual capped, not
//           10x: 400 / 645 / 860 / 2,015 -- stays >=40% under Zoho annual)
// Numbers are the owner's 2026-12-02 local-currency sheet, read from Web-Fire
// pricingConfig.ts (which sources them from localPriceLists.ts). GB, SG and NZ
// followed on 2026-12-09 -- see v16 below. Credit packs have no local-currency
// rail, so these markets' packs stay in USD (see `packCurrency`).
//
// v11 (2026-10-28): India's strikethrough anchors (₹999 / ₹3,999) removed — never
// charged. India prices themselves exclude GST.
//
// v15 (Web-Fire 2026-12-07 -> 2026-12-09) — THE CURRENT TABLE. Three changes,
// all verified against the live feed (hellobooks.ai/api/feed/pricing.json,
// read 2026-12-09) rather than against unreleased site code:
//
//  1. INDIA WAS REPRICED AND NOW SELLS STARTER (Web-Fire v13, founder-approved
//     "HelloBooks India Pricing vs Hisab Kitab" workbook, 6 Dec 2026). The
//     yearly price is the HEADLINE in India and monthly is ~2x the
//     yearly-equivalent; prices end in 9. Starter ₹2,499/yr is NEW and is the
//     Most Popular rung there. Business fell ₹19,999 -> ₹9,999 list and Scale
//     ₹49,999 -> ₹19,999, and Scale went on to ₹39,999 the next day (v16
//     below). Earlier notes in this file saying "India does not
//     sell Starter" and "India prices are unchanged" no longer hold.
//  2. 30% OFF EVERY YEARLY PLAN, IN EVERY MARKET (owner, 2026-12-08), taken off
//     the yearly LIST price each region authored — not off 12x monthly. The
//     `annual` figures below are therefore the DISCOUNTED charge and
//     `listAnnual` is what it came off. Monthly prices are untouched.
//     See ANNUAL_DISCOUNT_PCT for which tiers and regions are in.
//  3. Scale joined that discount on 2026-12-09 everywhere EXCEPT India, whose
//     yearly list is already its launch offer. India's Scale therefore carries
//     no `listAnnual`.
//
// v16 (Web-Fire 2026-12-09 -> 2026-12-10) -- THE CURRENT TABLE. Verified
// against the live feed (hellobooks.ai/api/feed/pricing.json, updatedAt
// 2026-12-10T12:22Z) and against pricingConfig.ts at 7aaaea90a. Three changes:
//
//  1. GB, SG AND NZ LEAVE THE USD LADDER (Web-Fire f5b6fafb8, owner
//     2026-12-09). They now publish GBP / SGD / NZD, read from
//     LOCAL_PRICE_LISTS exactly as CA / AU / AE already did, so there are no
//     USD-ladder markets left among the eight. The previous version of this
//     note held them in USD because the change was unreleased; it is released.
//     Their credit packs stay on the USD rail (`packCurrency`), as everywhere
//     else that bills locally.
//     🔴 The site states the precondition in as many words: Auth-V3 must carry
//     PricingByCountry + currency_options for each newly live country at
//     exactly these amounts, or the card is debited the USD list while the page
//     quotes local money. Web-Fire's own billingParity.ts records the GBP /
//     SGD / NZD rails as backed, and this catalog mirrors the site's published
//     truth -- it is not independent confirmation that checkout charges them.
//  2. INDIA SCALE'S YEARLY GOES 19,999 -> 39,999 and has NO yearly offer
//     (owner, 2026-12-10). The old price advertised a ~50% saving against
//     twelve monthly payments that the owner says does not exist on this rung,
//     so the year is now priced at about 12x monthly (12 x 3,339 = 40,068, a
//     0.2% gap). Scale in India still carries no `listAnnual`; every other
//     India rung keeps its offer untouched.
//  3. INDIA GAINS THE INVOICING RUNG at Rs 1,199 A YEAR, billed yearly only
//     (owner, 2026-12-09). India is the only market that prices it. See
//     RegionConfig.invoicing for why it is off the ladder.
const US_LADDER = {
  starter:  { monthly: 14.99, annual:   149 },
  pro:      { monthly: 39.99, annual:   279,  listAnnual:  399, anchor: 0 },
  business: { monthly: 79.99, annual:   559,  listAnnual:  799, anchor: 0 },
  scale:    { monthly:   199, annual:  1393,  listAnnual: 1990 },
  cpa:      { monthly:     0, annual:     0,  perClient: 0 },
  packs: { boost: 4.99, power: 12.99, mega: 29.99, ultra: 69.99 },
};

const REGIONS: RegionConfig[] = [
  { country: 'US', currency: 'USD', symbol: '$', ...US_LADDER },
  // India: workbook of 6 Dec 2026. Yearly is the headline; monthly is ~2x the
  // yearly-equivalent. Scale is OUT of the 30% yearly discount here (its list
  // is already the launch offer), so it has no listAnnual. Prices exclude GST.
  { country: 'IN', currency: 'INR', symbol: '₹',
    starter:  { monthly:   419, annual:  2499 },
    // Billed yearly only -- no `monthly`. India alone prices this rung.
    invoicing: { annual: 1199 },
    pro:      { monthly:   999, annual:  4199, listAnnual: 5999, anchor: 0 },
    business: { monthly:  1669, annual:  6999, listAnnual: 9999, anchor: 0 },
    // NO yearly offer on Scale in India (owner, 2026-12-10): the year is priced
    // at about twelve monthly payments (12 x 3,339 = 40,068), so there is no
    // saving to advertise and no `listAnnual`. Was 19,999.
    scale:    { monthly:  3339, annual: 39999 },
    cpa:      { monthly:     0, annual:     0,  perClient: 0 },
    packs: { boost: 249, power: 699, mega: 1999, ultra: 4999 } },
  // CA, AU, AE bill in their own currency (v14, 2026-11-27 -> 2026-12-03). Plan
  // figures are the owner's 2026-12-02 local sheet via pricingConfig.ts; packs
  // have no local rail so they stay USD (packCurrency). GB/SG/NZ joined them
  // on 2026-12-09.
  { country: 'CA', currency: 'CAD', symbol: 'C$',
    starter:  { monthly:  15, annual:  150 },
    pro:      { monthly:  30, annual:  210, listAnnual:  300, anchor: 0 },
    business: { monthly:  45, annual:  315, listAnnual:  450, anchor: 0 },
    scale:    { monthly: 180, annual: 1260, listAnnual: 1800 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
  // GB, SG and NZ bill in their own currency since 2026-12-09 (Web-Fire
  // f5b6fafb8). Figures via pricingConfig.ts from localPriceLists.ts; annual
  // list is 10x monthly, and `annual` below is that list less the 30% offer.
  { country: 'GB', currency: 'GBP', symbol: '\u00a3',
    starter:  { monthly: 10, annual: 100 },
    pro:      { monthly: 20, annual: 140, listAnnual: 200, anchor: 0 },
    business: { monthly: 25, annual: 175, listAnnual: 250, anchor: 0 },
    scale:    { monthly: 65, annual: 455, listAnnual: 650 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
  { country: 'AU', currency: 'AUD', symbol: 'A$',
    starter:  { monthly:  15, annual:  150 },
    pro:      { monthly:  30, annual:  210, listAnnual:  300, anchor: 0 },
    business: { monthly:  50, annual:  350, listAnnual:  500, anchor: 0 },
    scale:    { monthly: 125, annual:  875, listAnnual: 1250 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
  // AE's yearly list is capped rather than 10x monthly (stays >=40% under Zoho
  // annual), so its discounted figures are not round numbers.
  { country: 'AE', currency: 'AED', symbol: 'AED ',
    starter:  { monthly:  40, annual:  400 },
    pro:      { monthly:  75, annual:  451, listAnnual:  645, anchor: 0 },
    business: { monthly:  95, annual:  602, listAnnual:  860, anchor: 0 },
    scale:    { monthly: 205, annual: 1411, listAnnual: 2015 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
  { country: 'SG', currency: 'SGD', symbol: 'S$',
    starter:  { monthly:  15, annual: 150 },
    pro:      { monthly:  30, annual: 210, listAnnual:  300, anchor: 0 },
    business: { monthly:  50, annual: 350, listAnnual:  500, anchor: 0 },
    scale:    { monthly: 130, annual: 910, listAnnual: 1300 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
  { country: 'NZ', currency: 'NZD', symbol: 'NZ$',
    starter:  { monthly:  15, annual: 150 },
    pro:      { monthly:  30, annual: 210, listAnnual:  300, anchor: 0 },
    business: { monthly:  45, annual: 315, listAnnual:  450, anchor: 0 },
    scale:    { monthly: 120, annual: 840, listAnnual: 1200 },
    cpa: US_LADDER.cpa, packs: US_LADDER.packs,
    packCurrency: { currency: 'USD', symbol: 'US$' } },
];

/**
 * The currency each priced region is actually BILLED in (its REGIONS currency),
 * which since 2026-12-09 matches the country's own currency in all eight
 * priced regions: India → INR, Canada → CAD, the UK → GBP, Australia → AUD,
 * the UAE → AED, Singapore → SGD, New Zealand → NZD, the US → USD. CREDIT
 * PACKS ARE THE EXCEPTION and are billed in USD everywhere outside the US and
 * India (`RegionConfig.packCurrency`), so a pack quote must not reuse the
 * plan's currency. Use this, never a books/reporting currency, to state what a
 * card is charged.
 */
export const BILLING_CURRENCY_BY_COUNTRY: Record<CountryCode, CurrencyCode> =
  Object.fromEntries(REGIONS.map((r) => [r.country, r.currency])) as Record<CountryCode, CurrencyCode>;

// ---------------------------------------------------------------------------
// The yearly offer and the company ladder
//
// Mirrored from Web-Fire pricingConfig.ts (ANNUAL_DISCOUNT_PCT,
// ANNUAL_DISCOUNT_TIERS, ANNUAL_DISCOUNT_LADDER, INCLUDED_COMPANIES,
// EXTRA_COMPANY_PRICES). An agent quoting a yearly figure needs all of this,
// because the headline 30% is not the whole rule: the rate depends on the tier,
// the market and how many companies the buyer adds.
// ---------------------------------------------------------------------------

/**
 * 30% OFF EVERY YEARLY PLAN, IN EVERY MARKET (owner direction, 2026-12-08).
 *
 * Taken off the yearly LIST price (`PlanPrice.anchorAnnual`), not off 12x
 * monthly. The `annual` figure in this catalog is ALREADY discounted, so never
 * apply this percentage to it again.
 *
 * TWO THINGS NOT TO CONFLATE:
 *  1. "30% off the yearly price" is a different statement from "save X% by
 *     paying yearly". The second is `annual` against 12x `monthly`, is
 *     per-tier, and is bigger — US Pro saves ~42% that way. Both are true;
 *     quoting one as the other is not.
 *  2. India stacks this on its own launch offer, whose yearly list was already
 *     about half the monthly-equivalent, so India Pro reads ~65% below monthly.
 *     That is deliberate.
 */
export const ANNUAL_DISCOUNT_PCT = 30;

/** Tiers the yearly discount applies to: Pro, Business and Scale.
 *  Starter is deliberately OUT — its offer is earned by adding a company (see
 *  yearlyOfferPct). Free and the Partner Program have no yearly price. */
export const ANNUAL_DISCOUNT_TIERS: ReadonlySet<PlanType> =
  new Set<PlanType>(['pro', 'business', 'scale']);

/** Countries where SCALE keeps its yearly list price (owner, 2026-12-09: the
 *  yearly offer on Scale is for every market except India, whose yearly list is
 *  already the launch offer). Pro and Business are discounted everywhere. */
export const SCALE_ANNUAL_DISCOUNT_EXCLUDED_COUNTRIES: ReadonlySet<string> =
  new Set<string>(['IN']);

/**
 * Whether the yearly discount applies to a tier in a country. Pass `country`
 * whenever it is known — without it Scale reads as discounted, which is right
 * everywhere but India.
 */
export function annualDiscountApplies(plan: PlanType, country?: string): boolean {
  if (!ANNUAL_DISCOUNT_TIERS.has(plan)) return false;
  if (plan === 'scale' && country && SCALE_ANNUAL_DISCOUNT_EXCLUDED_COUNTRIES.has(country)) return false;
  return true;
}

/**
 * THE YEARLY OFFER DEEPENS WITH EXTRA COMPANIES (owner, 2026-12-08).
 *
 *   extras = 0   30% on Pro/Business/Scale; nothing on Starter
 *   extras = 1   30%
 *   extras >= 2  38%
 *
 * ONLY 30% AND 38% ARE OWNER-GIVEN. Nothing was said about a third step, so 38%
 * is where it stops — a fourth or tenth company stays at 38% rather than
 * extrapolating a rate nobody set. Add a row here to extend it; never compute
 * one.
 */
export const ANNUAL_DISCOUNT_LADDER: readonly { minExtraCompanies: number; pct: number }[] = [
  { minExtraCompanies: 2, pct: 38 },
  { minExtraCompanies: 1, pct: 30 },
];

function ladderPct(extraCompanies: number): number {
  return ANNUAL_DISCOUNT_LADDER.find((step) => extraCompanies >= step.minExtraCompanies)?.pct ?? 0;
}

export interface YearlyOfferOpts {
  /** Is the quote for yearly billing? Monthly is never discounted. */
  yearly: boolean;
  /** Companies the buyer wants, including the ones the tier includes. */
  companies: number;
  /** Companies the tier includes — INCLUDED_COMPANIES[plan]. */
  included: number;
  /** ISO country code. Pass it so Scale is read correctly in India. */
  country?: string;
}

/**
 * The yearly discount percentage for one quote, at the company count asked
 * for. 0 means no offer. Starter earns its first 30% by adding a company
 * (owner, 2026-12-08) — which is why no static Starter price may claim a
 * discount.
 */
export function yearlyOfferPct(plan: PlanType, opts: YearlyOfferOpts): number {
  if (!opts.yearly) return 0;
  if (!annualDiscountApplies(plan, opts.country) && plan !== 'starter') return 0;
  const extras = Math.max(0, opts.companies - opts.included);
  const base = annualDiscountApplies(plan, opts.country) ? ANNUAL_DISCOUNT_PCT : 0;
  return Math.max(base, ladderPct(extras));
}

/** A yearly list price discounted by an explicit percentage, rounded to whole
 *  currency units exactly as the marketing site rounds it. */
export function discountedAnnualBy(listAnnual: number, pct: number): number {
  if (!Number.isFinite(listAnnual) || listAnnual <= 0) return 0;
  if (!Number.isFinite(pct) || pct <= 0) return listAnnual;
  return Math.round(listAnnual * (1 - pct / 100));
}

/**
 * Companies (legal entities) included in each paid tier — the same counts in
 * every market (owner, 2026-12-08). Scale is UNLIMITED, so it is absent rather
 * than holding a number, and it never shows a company stepper. Free is one
 * company and has no stepper either.
 */
export const INCLUDED_COMPANIES: Partial<Record<PlanType, number>> = {
  starter: 1,
  pro: 4,
  business: 4,
};

/**
 * Price of ONE extra company, per priced market, in that market's plan
 * currency, on any paid plan.
 *
 * PROVENANCE MATTERS HERE, so it is carried in the data: only India's pair is
 * owner-authored (₹1,499/yr · ₹249/mo). Every other market's figure is DERIVED
 * on the marketing site as 25% of that market's Pro list price, rounded to the
 * market's own charm rule. They are published prices — the stepper on each
 * country's pricing page charges them — but an agent asked to justify one
 * should say it follows the 25%-of-Pro rule, not that it was set by hand.
 *
 * 🔴 GB, SG AND NZ ARE A THIRD CASE, and it is why `basis` exists at all. Their
 * amounts (99 / 9.99) were derived when those markets were priced in USD on the
 * US ladder. On 2026-12-09 they moved to GBP / SGD / NZD and Web-Fire's
 * EXTRA_COMPANY_PRICES was NOT re-derived, so the pricing page now renders the
 * same numeral under the local symbol — £99 a year, where 25% of the UK's £200
 * Pro list would be £50. The figure below is therefore what the stepper
 * actually charges, carried faithfully, but it is NOT the 25% rule applied to
 * the local list. An agent quoting one of these three must say it is the
 * published price and not claim a rule behind it. Fix belongs in Web-Fire; when
 * it lands, update the numerals here and move `basis` back.
 */
export const EXTRA_COMPANY_PRICES: Partial<Record<CountryCode, {
  annual: number;
  monthly: number;
  currency: CurrencyCode;
  symbol: string;
  basis:
    | 'owner-authored'
    | 'derived-25pct-of-pro'
    /** Derived against the old USD list, then relabelled when the market left
     *  it. Published and charged, but not re-derived — see above. */
    | 'derived-pre-currency-switch';
}>> = {
  IN: { annual: 1499, monthly: 249, currency: 'INR', symbol: '₹', basis: 'owner-authored' },
  US: { annual: 99, monthly: 9.99, currency: 'USD', symbol: '$', basis: 'derived-25pct-of-pro' },
  GB: { annual: 99, monthly: 9.99, currency: 'GBP', symbol: '£', basis: 'derived-pre-currency-switch' },
  SG: { annual: 99, monthly: 9.99, currency: 'SGD', symbol: 'S$', basis: 'derived-pre-currency-switch' },
  NZ: { annual: 99, monthly: 9.99, currency: 'NZD', symbol: 'NZ$', basis: 'derived-pre-currency-switch' },
  CA: { annual: 75, monthly: 7.5, currency: 'CAD', symbol: 'C$', basis: 'derived-25pct-of-pro' },
  AU: { annual: 75, monthly: 7.5, currency: 'AUD', symbol: 'A$', basis: 'derived-25pct-of-pro' },
  AE: { annual: 160, monthly: 19, currency: 'AED', symbol: 'AED ', basis: 'derived-25pct-of-pro' },
};

/** The USD/default extra-company price, for supported countries with no local
 *  price table of their own (they are quoted the US list). */
export const EXTRA_COMPANY_PRICE_DEFAULT = EXTRA_COMPANY_PRICES.US!;

/**
 * India's yearly launch offer is time-limited (owner, 6 Dec 2026). Single-
 * sourced so every surface states the same day. India only — no other market
 * publishes an end date for the 30% yearly offer.
 */
export const IN_ANNUAL_OFFER_ENDS = '31 December 2026';

type RegionalPaidPlan = 'starter' | 'invoicing' | 'pro' | 'business' | 'scale' | 'cpa';

/**
 * Prices for one regional tier, across the regions that actually sell it.
 *
 * Regions with no block for `plan` (Starter and Scale outside the US) are
 * OMITTED rather than priced, so an agent asking for Starter in India gets an
 * empty price list — the honest answer — instead of a US dollar figure
 * labelled 'IN'.
 */
function pricesFor(plan: RegionalPaidPlan): PlanPrice[] {
  const out: PlanPrice[] = [];
  for (const r of REGIONS) {
    const tier = r[plan];
    if (!tier) continue; // tier not sold in this region
    out.push({
      country: r.country,
      currency: r.currency,
      symbol: r.symbol,
      // Invoicing has no monthly term, so its `monthly` is absent, not zero at
      // a price. It publishes 0 alongside Plan.annualOnly, which is what tells
      // a caller the difference between "no monthly cadence" and "free".
      monthly: tier.monthly ?? 0,
      annual: tier.annual,
      anchorAnnual: 'listAnnual' in tier ? tier.listAnnual ?? 0 : 0,
      anchorMonthly: 'anchor' in tier ? tier.anchor : 0,
    });
  }
  return out;
}

function freePrices(): PlanPrice[] {
  return REGIONS.map((r) => ({
    country: r.country,
    currency: r.currency,
    symbol: r.symbol,
    monthly: 0,
    annual: 0,
    anchorAnnual: 0,
    anchorMonthly: 0,
  }));
}

/**
 * Add-ons are stackable per-entity SKUs priced in USD on the marketing site.
 * They are NOT replicated across the 8 regional currencies — checkout converts
 * at FX. We expose USD only to keep parity with hellobooks.ai/pricing/add-ons.
 */
function usdAddonPrice(monthly: number, annual: number): PlanPrice[] {
  return [{
    country: 'US', currency: 'USD', symbol: '$',
    monthly, annual, anchorAnnual: 0, anchorMonthly: 0,
  }];
}

export const PLANS: Plan[] = [
  {
    plan: 'free',
    name: 'Free',
    tagline: 'Everything you need to start',
    monthlyAiCredits: null,
    aiCreditsNote: FREE_AI_CREDITS_NOTE,
    lifetimeTransactionLimit: FREE_TRANSACTION_LIMIT,
    features: FREE_FEATURES,
    featuresByCountry: featuresByCountryFor('free', FREE_FEATURES),
    prices: freePrices(),
    publicSignupUrl: 'https://hellobooks.ai/pricing',
  },
  {
    plan: 'starter',
    name: 'Starter',
    tagline: 'A first paid step — more users and bank feeds',
    monthlyAiCredits: 7500,
    features: STARTER_FEATURES,
    featuresByCountry: featuresByCountryFor('starter', STARTER_FEATURES),
    // All 8 priced regions, India included since 2026-12-07. See RegionConfig.
    prices: pricesFor('starter'),
    publicSignupUrl: 'https://hellobooks.ai/pricing',
  },
  {
    // INDIA ONLY and OFF THE LADDER — `prices` carries one entry (IN) because
    // no other market prices it, and `annualOnly` says the monthly figure of 0
    // is not a free monthly term. Deliberately absent from compare_plans,
    // recommend_plan and estimate_annual_cost, which model the Free → Scale
    // ladder; Web-Fire keeps it out of PLAN_LADDER and the comparison table for
    // the same reason. See INDIA_INVOICING_FEATURES.
    plan: 'invoicing',
    name: 'Invoicing',
    tagline: 'Raise invoices and get paid — billed yearly',
    // DERIVED on the site, not authored by the owner, and to be reconciled with
    // Auth-V3 before launch: a 5,000 allowance sits between Free's 2,500 and
    // Starter's 7,500.
    monthlyAiCredits: 5000,
    annualOnly: true,
    features: INDIA_INVOICING_FEATURES,
    featuresByCountry: { IN: INDIA_INVOICING_FEATURES },
    prices: pricesFor('invoicing'),
    publicSignupUrl: 'https://hellobooks.ai/in/pricing',
  },
  {
    plan: 'pro',
    name: 'Pro',
    tagline: 'AI-powered automation for growing businesses',
    monthlyAiCredits: 15000,
    features: PRO_FEATURES,
    featuresByCountry: featuresByCountryFor('pro', PRO_FEATURES),
    prices: pricesFor('pro'),
    publicSignupUrl: 'https://hellobooks.ai/pricing',
  },
  {
    plan: 'business',
    name: 'Business',
    tagline: 'Heavier ops + analytics for multi-entity & inventory-led businesses',
    monthlyAiCredits: 50000,
    features: BUSINESS_FEATURES,
    featuresByCountry: featuresByCountryFor('business', BUSINESS_FEATURES),
    prices: pricesFor('business'),
    publicSignupUrl: 'https://hellobooks.ai/pricing',
  },
  {
    plan: 'scale',
    name: 'Scale',
    tagline: 'For groups that outgrow standard accounting software',
    monthlyAiCredits: 150000,
    features: SCALE_FEATURES,
    featuresByCountry: featuresByCountryFor('scale', SCALE_FEATURES),
    // All 8 priced regions. See RegionConfig.
    prices: pricesFor('scale'),
    publicSignupUrl: 'https://hellobooks.ai/pricing',
  },
  {
    plan: 'cpa',
    name: 'Partner Program',
    tagline: 'Free to join — resell Pro/Business, earn a wholesale discount that grows with you',
    monthlyAiCredits: -1,
    features: CPA_FEATURES,
    prices: pricesFor('cpa'),
    publicSignupUrl: 'https://hellobooks.ai/partner-program/apply',
  },
  {
    plan: 'warehouse-addon',
    name: 'Warehouse Add-on',
    tagline: 'Per-entity warehouse module — stacks on any paid plan',
    monthlyAiCredits: 0,
    features: WAREHOUSE_ADDON_FEATURES,
    prices: usdAddonPrice(9, 90),
    publicSignupUrl: 'https://hellobooks.ai/warehouse',
  },
  {
    plan: 'manufacturing-addon',
    name: 'Manufacturing Add-on',
    tagline: 'Per-entity manufacturing module — stacks on any paid plan',
    monthlyAiCredits: 0,
    features: MANUFACTURING_ADDON_FEATURES,
    prices: usdAddonPrice(14, 140),
    publicSignupUrl: 'https://hellobooks.ai/manufacturing',
  },
];

// ---------------------------------------------------------------------------
// Credit packs — one-time pay-as-you-go AI credit top-ups (Doc 19 v2).
// Stack on any paid plan (not Free — Free users upgrade for more, 2026-09-29). Priced per region; mirrors PACKS_BY_REGION
// in pricingConfig.ts and the addOns array in hellobooks.ai/api/feed/pricing.json.
// ---------------------------------------------------------------------------

export type CreditPackId = 'boost' | 'power' | 'mega' | 'ultra';

export interface PackPrice {
  country: string;
  currency: CurrencyCode | string;
  symbol: string;
  price: number;
  pricingCountry?: CountryCode;
  billingNote?: string;
}

export interface CreditPack {
  id: CreditPackId;
  name: string;
  credits: number;
  prices: PackPrice[];
  publicUrl: string;
}

const PACK_META: { id: CreditPackId; name: string; credits: number }[] = [
  { id: 'boost', name: 'Boost credit pack', credits: 5000 },
  { id: 'power', name: 'Power credit pack', credits: 15000 },
  { id: 'mega', name: 'Mega credit pack', credits: 50000 },
  { id: 'ultra', name: 'Ultra credit pack', credits: 150000 },
];

export const CREDIT_PACKS: CreditPack[] = PACK_META.map((meta) => ({
  id: meta.id,
  name: meta.name,
  credits: meta.credits,
  prices: REGIONS.map((r) => ({
    country: r.country,
    // Packs ride the USD rail in CA/AU/AE even though plans bill locally.
    currency: r.packCurrency?.currency ?? r.currency,
    symbol: r.packCurrency?.symbol ?? r.symbol,
    price: r.packs[meta.id],
  })),
  publicUrl: 'https://hellobooks.ai/pricing',
}));
