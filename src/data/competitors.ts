/**
 * Competitor positioning catalog — public marketing-derived positioning data
 * for accounting / bookkeeping products that HelloBooks is most often compared
 * to in evaluation queries.
 *
 * Sourced from the public marketing comparison pages:
 *   - marketing/comparison-pages/hellobooks-vs-quickbooks.md
 *   - marketing/comparison-pages/hellobooks-vs-xero.md
 *   - marketing/comparison-pages/hellobooks-vs-freshbooks.md
 *   - marketing/strategy/18-Wave-vs-HelloBooks-Free-Feature-Comparison.md
 *   - marketing/strategy/16-Competitor-Feature-Matrix-Analysis.md
 *   - marketing/strategy/45-Tally-Migration-Tool-Spec.md
 *
 * The India desktop/mobile rivals (Vyapar, BUSY, Marg, HisabKitab) are grounded
 * in each vendor's own public pricing/product pages, read 2026-12-24. MYOB,
 * Odoo, Refrens and Swipe were read the same way on 2026-12-28. Sage's site
 * could not be read, so its figures come from third-party reviews and its
 * `pricingNote` says so. Figures are date-stamped because this pricing moves often.
 *
 * `whereTheyWin` is intentionally honest — agents that surface this data have
 * to be trustable. Hand-waving away real competitor strengths is what makes a
 * bot's evaluation read like brochure copy, which loses buyer trust faster
 * than admitting trade-offs.
 *
 * The same bar applies to `whereWeWin`, and that is the half which has actually
 * slipped. Every bullet must name something a buyer could verify inside a free
 * trial TODAY — not something on the roadmap, and not something built but
 * shipping behind an unset feature flag. A claim a prospect can falsify in ten
 * minutes costs more trust than the feature would ever have won. Before adding a
 * compliance bullet, check the owning entry in the backend features.yaml reads
 * `stable`; before adding an AI bullet, check the flag is on in production.
 *
 * Public-only data: no customer references, no internal hostnames, no auth.
 */

import type { CountryCode } from './plans.js';

export type CompetitorTier = 'primary' | 'secondary';

export interface Competitor {
  id: string;
  name: string;
  /** Country where this competitor has the strongest install base. 'global' if no single market dominates. */
  primaryCountry: CountryCode | 'global';
  /** Countries where the competitor is also commonly evaluated against HelloBooks. */
  alsoIn: CountryCode[];
  /** Primary = head-on rival HelloBooks loses real deals to. Secondary = adjacent / segment-specific overlap. */
  tier: CompetitorTier;
  /** Short label describing the segment this competitor owns (e.g. "US/CA free accounting", "India desktop incumbent"). */
  segment: string;
  /** One-paragraph honest positioning summary used as the canonical bot answer to "tell me about X". */
  positioningSummary: string;
  whereWeWin: string[];
  whereTheyWin: string[];
  /** Public pricing posture, e.g. "Public USD pricing, $38–$275/mo" or "Demo-gated; per-quote". */
  pricingNote?: string;
  /** The competitor's public website. */
  publicUrl?: string;
  /** Our public comparison page for this competitor, if published. */
  comparisonUrl?: string;
}

export const COMPETITORS: Competitor[] = [
  {
    id: 'quickbooks',
    name: 'QuickBooks Online',
    primaryCountry: 'US',
    alsoIn: ['CA', 'GB', 'AU'],
    tier: 'primary',
    segment: 'Global incumbent — small-business accounting',
    positioningSummary:
      'QuickBooks Online (Intuit) is the default cloud accounting product in the US ' +
      'and Canada, with a deep accountant ecosystem and a mature payroll + tax-filing ' +
      'add-on stack. HelloBooks is AI-first where QuickBooks bolted AI on later; we ' +
      'compete primarily on automation depth, unlimited users, and a guided one-time ' +
      'QuickBooks migration for buyers who want to move without losing their existing ledger. ' +
      'QuickBooks is NOT a competitor in India: Intuit closed new sign-ups in July 2022 and ' +
      'withdrew product access entirely on 1 July 2023, so an Indian buyer comparing us to ' +
      'QuickBooks is almost certainly evaluating Zoho Books or Tally instead.',
    whereWeWin: [
      'AI auto-categorization with pattern learning vs. QuickBooks rule-based categorisation',
      'Inventory and POS bundled in the ledger rather than sold as separate SKUs',
      'AI-powered bills + invoice OCR ingests payables without manual entry',
      'Unlimited users on Pro and above (Starter allows 5) vs. QuickBooks per-seat ladder ($38 → $85 → $140 → $340/mo, regular US list prices read 2026-11-25)',
      'Multi-currency with live FX from Pro ($39.99/mo) vs. QuickBooks Plus and above ($140/mo)',
      'Guided one-time QuickBooks migration (company-file import) — run QuickBooks in parallel during cut-over',
      'India e-invoicing (IRN) and e-way bill ship today, with TDS/TCS ledgers built in',
    ],
    whereTheyWin: [
      '750+ third-party app integrations vs. our growing marketplace',
      'TurboTax integration for direct US federal + state tax filing',
      'Brand recognition — most US/CA accountants are already QuickBooks-certified',
      'Mature payroll product on US side; ours integrates HelloTime + partner payroll',
      'Years of audit + compliance battle-testing at scale',
    ],
    pricingNote: 'Regular US list prices (read 2026-11-25, monthly billing, ex-tax): Simple Start $38 / Essentials $85 / Plus $140+ / Advanced $340; promotional intro discounts (e.g. 70% off for 3 months) are time-limited and not counted. HelloBooks US: Starter $14.99 / Pro $39.99 / Business $79.99 / Scale $199 per month.',
    publicUrl: 'https://quickbooks.intuit.com',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-quickbooks',
  },
  {
    id: 'xero',
    name: 'Xero',
    primaryCountry: 'AU',
    alsoIn: ['NZ', 'GB', 'US', 'CA'],
    tier: 'primary',
    segment: 'Global cloud accounting — ANZ + UK strongest',
    positioningSummary:
      'Xero is the leading cloud accounting product in Australia and New Zealand, with ' +
      'strong UK depth and a sizeable advisor network. HelloBooks competes on AI ' +
      'automation (Xero ships bank rules, not learning categorisation), removing ' +
      'plan-tier feature gating, and giving multi-currency + unlimited invoices on ' +
      'plans where Xero reserves them for its top tiers.',
    whereWeWin: [
      'True AI categorization that learns patterns vs. Xero hand-tuned bank rules',
      'India statutory depth (GST, e-invoicing, TDS/TCS) that Xero does not cover',
      "No artificial invoice / bill caps — Xero's entry plan (Ignite) limits invoices/bills per month",
      'Multi-currency included from HelloBooks Pro; Xero reserves it for its Comprehensive / Ultimate tiers (AU/NZ/UK) and its top US plan',
      'AI-powered payables vs. manual bill entry in Xero',
      'Guided QuickBooks migration path — Xero has no QB migration path',
      'Built-in CPA practice management; Xero requires separate Xero HQ product',
    ],
    whereTheyWin: [
      '1,000+ app integrations and a deep ANZ industry-vertical app marketplace',
      '15+ years of platform maturity at enterprise scale',
      'Xero-certified advisor network is the largest in ANZ',
      'Deep ANZ payroll and tax compliance (Modern Awards, AU STP2, NZ IRD)',
      'Industry-standard among ANZ accounting firms — workflow lock-in is real',
    ],
    pricingNote: 'Regular US list prices (read 2026-11-25, ex-tax, promos ignored): Early $27 / Growing $59 / Established $97 — Xero US sells no fourth plan. Pricing varies by region; AU/NZ/UK use the Ignite / Grow / Comprehensive / Ultimate lineup (entry plan is invoice-capped; multi-currency sits on Comprehensive and above).',
    publicUrl: 'https://www.xero.com',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-xero',
  },
  {
    id: 'freshbooks',
    name: 'FreshBooks',
    primaryCountry: 'US',
    alsoIn: ['CA', 'GB', 'AU'],
    tier: 'secondary',
    segment: 'Invoicing-first SaaS for freelancers and small service teams',
    positioningSummary:
      'FreshBooks started as invoicing for freelancers and has steadily added accounting. ' +
      'It wins on invoice UX polish and built-in time tracking for solo billable-hours ' +
      'workflows. HelloBooks competes when the buyer wants real bookkeeping automation, ' +
      'more than 5 clients, or unlimited team seats — FreshBooks gates all three.',
    whereWeWin: [
      'AI does the bookkeeping vs. FreshBooks requiring manual categorise + reconcile',
      'No client limit — FreshBooks Lite caps you at 5 clients ($23/mo)',
      'No per-user fees — FreshBooks adds $11/mo per extra team member',
      'Guided QuickBooks migration; FreshBooks has none',
      'India statutory compliance — GST, e-invoicing, e-way bill — broader than FreshBooks',
    ],
    whereTheyWin: [
      'Polished invoicing UX, including the client-facing payment view',
      'Built-in time tracking is ideal for freelancers billing by the hour',
      'Mature proposal + estimate workflow',
      'Simpler interface for solo operators who only need invoicing + expenses',
    ],
    pricingNote: 'Public USD pricing roughly $21–$65/mo (Lite/Plus/Premium); +$11/mo per additional user; Lite caps billable clients at 5.',
    publicUrl: 'https://www.freshbooks.com',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-freshbooks',
  },
  {
    id: 'wave',
    name: 'Wave',
    primaryCountry: 'US',
    alsoIn: ['CA'],
    tier: 'secondary',
    segment: 'Free accounting for solopreneurs (US + CA)',
    positioningSummary:
      'Wave ships free accounting + invoicing for US and Canadian solo operators, ' +
      'monetising via payment processing and payroll. HelloBooks Free competes head-on ' +
      'with substantially more features at the same $0 price — bank connections via ' +
      'Plaid, AR/AP aging, full mobile app — and a much wider regional footprint.',
    whereWeWin: [
      'HelloBooks Free includes AI chatbot, OCR, smart categorization, AR/AP aging — Wave Free has none of these',
      'Bank connection via Plaid on Free plan (US/CA/UK); Wave Starter has had no bank imports since 1 June 2026 — they need Pro ($19/mo)',
      'Full mobile app on Free; Wave mobile is invoicing-only',
      '187 public country hubs with 8 priced markets; Wave is US + Canada only',
      '2 included users on Free plan; Wave Free is 1 user',
    ],
    whereTheyWin: [
      'Brand recognition as "the free option" among US/CA solopreneurs',
      'Integrated Wave Payments (card processing) is well established',
      'Wave Payroll covers all US states + every CA province',
      'Simpler interface for users who only need invoicing + expense capture',
    ],
    pricingNote: 'Wave Starter is free; Wave Pro is $19/mo or $190/yr (US, regular price read 2026-11-25; Wave also advertised 50% off the first 3 months on monthly billing). Since 1 June 2026 automatic bank imports and collaborators are Pro-only. Receipts add-on $8/mo, payroll from $40/mo, Wave Advisors bookkeeping from $149/mo.',
    publicUrl: 'https://www.waveapps.com',
  },
  {
    id: 'zoho-books',
    name: 'Zoho Books',
    primaryCountry: 'IN',
    alsoIn: ['US', 'GB', 'AE', 'CA', 'AU'],
    tier: 'primary',
    segment: 'India SMB accounting with global reach (Zoho One suite)',
    positioningSummary:
      'Zoho Books is the most credible India-built cloud accounting alternative to ' +
      'Tally, and is also pushed globally via the Zoho One bundle. It overlaps deeply ' +
      'with HelloBooks on India GST + e-invoice + e-way bill, but our AI-native ' +
      'positioning, transparent pricing on Indian rupees, and tighter HelloTime ' +
      'attendance + payroll loop are the wedge.',
    whereWeWin: [
      'AI-first bookkeeping — Zoho Books AI is still primarily templated rules',
      'Native HelloTime + HelloGrowth CRM tenancy gives one-login attendance → payroll → P&L',
      'Compliance calendar with PF / ESI / PT / GST due-dates pre-loaded',
      'Guided QuickBooks + Xero migration path',
      'India GST e-invoice + e-way bill generation — fewer hand-offs than Zoho',
    ],
    whereTheyWin: [
      'Zoho One bundle gives 40+ apps (CRM, HRMS, Desk, etc.) under one subscription',
      'Mature India payroll add-on (Zoho Payroll) with PF/ESI/PT/TDS coverage',
      'Larger India CA / accountant install base; better channel reach',
      'Longer track record in the Indian market — established trust',
      'Deeper international footprint outside India + AE',
    ],
    pricingNote: 'US list prices (read 2026-11-25, monthly, ex-tax): Standard $20 / Professional $50 / Premium $70 / Elite $150. India: INR ₹749–₹7,999/mo (Standard ₹749 / Professional ₹1,499 / Premium ₹2,999 / Elite ₹4,999 / Ultimate ₹7,999); free tier for businesses under ₹25L turnover; Zoho One bundle priced separately.',
    publicUrl: 'https://www.zoho.com/books',
  },
  {
    id: 'tally',
    name: 'Tally (Tally Solutions)',
    primaryCountry: 'IN',
    alsoIn: ['AE'],
    tier: 'primary',
    segment: 'India desktop accounting incumbent (7M+ businesses)',
    positioningSummary:
      'Tally is the dominant India desktop accounting product with 7M+ businesses ' +
      'locked in by switching cost and CA familiarity. HelloBooks does not "beat" ' +
      'Tally feature-for-feature in core ledger workflows — we win the cloud + AI + ' +
      'mobile + multi-entity story, and our Tally Migration Tool (master data + ' +
      'transactions) is built specifically to remove the "but my data is in Tally" ' +
      'objection. Most Tally users move when they outgrow desktop, not before.',
    whereWeWin: [
      'Cloud-native — no on-prem install, no remote-desktop hacks for distributed teams',
      'AI categorisation, OCR, and chatbot — none of which Tally Prime ships',
      'Native mobile app (iOS + Android); Tally mobile is third-party add-ons',
      'Multi-entity + multi-currency in one tenancy; Tally needs separate company files',
      'Tally Migration Tool ports master data + transactions in a guided flow',
      'Real-time bank reconciliation; Tally bank rec is manual',
    ],
    whereTheyWin: [
      '7M+ Indian businesses already running on Tally — CA familiarity is universal',
      'Decades of edge-case statutory coverage baked in (especially inventory + JV workflows)',
      'One-time license cost is attractive vs. SaaS for small India businesses',
      'Works fully offline — important for spotty-connectivity sites',
      'Trusted brand at India tax filings; CA workflows are Tally-shaped',
    ],
    pricingNote: 'Tally Prime perpetual licence ₹18,000 (Silver, single-user) or ₹54,000 (Gold, multi-user); annual TSS renewals separate.',
    publicUrl: 'https://tallysolutions.com',
  },
  {
    id: 'vyapar',
    name: 'Vyapar',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'primary',
    segment: 'India micro/small-business billing — free mobile app + desktop licence',
    positioningSummary:
      'Vyapar is a widely used billing, inventory and GST app for Indian micro and small ' +
      'businesses and retailers, with a free mobile plan and paid desktop plans. It is ' +
      'offline-first: data is saved on the device and syncs when online, with multi-device ' +
      'sync, role-based users and an AI bill scanner on offer. HelloBooks is a cloud ' +
      'accounting ledger rather than a billing app; we win when a growing business needs ' +
      'consolidated multi-entity books, deeper GST/TDS work or operations outside India, while ' +
      'Vyapar wins on offline use and simplicity at a shop counter.',
    whereWeWin: [
      'Runs in the browser as a full cloud ledger, with no desktop install to maintain',
      'AI beyond bill scanning — bank-transaction categorisation, and an in-app assistant that can query books and post entries with approval (Pro)',
      'Several legal entities under one organisation with consolidated P&L and Balance Sheet (Scale plan)',
      'GSTR-2B reconciliation and section-wise TDS reporting alongside e-invoice and e-way bill',
      '8 priced markets with local tax packs, for businesses that also trade outside India',
    ],
    whereTheyWin: [
      'Lifetime-free mobile plan covering essential billing',
      'Keeps working offline and syncs later, which matters in low-connectivity areas',
      'Simple counter billing built for retailers',
      'Strong brand familiarity among Indian micro-businesses',
      'E-invoice, e-way bill and TDS/TCS on invoices already covered on its Gold plan',
    ],
    pricingNote: 'Read 2026-12-28 on vyaparapp.in: free mobile plan with basic features; desktop Silver ₹3,799, Gold ₹4,099, Retail Pro ₹8,999. The billing period could not be confirmed, so check it with Vyapar before quoting or comparing these. For HelloBooks India prices call list_plans with country=IN; do not assume either product is cheaper.',
    publicUrl: 'https://vyaparapp.in',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-vyapar',
  },
  {
    id: 'busy',
    name: 'BUSY',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'secondary',
    segment: 'India desktop accounting for traders / inventory-heavy SMEs',
    positioningSummary:
      'BUSY is a long-established India desktop accounting product popular with traders, ' +
      'wholesalers and inventory-heavy SMEs for its stock, multi-godown and GST reporting. ' +
      'It is desktop-first: full cloud access (BUSY Online) is a separate paid add-on, and a ' +
      'mobile app is free for the first year only. It sells both perpetual licences and ' +
      'BUSY Magic subscriptions, whose Smart plan and above add AI voucher scanning. HelloBooks ' +
      'competes on being cloud-native with AI and consolidated multi-entity books, while BUSY ' +
      'wins on mature inventory workflows and a one-time licence.',
    whereWeWin: [
      'Cloud access is the product, not an add-on; BUSY charges separately for BUSY Online',
      'AI beyond voucher scanning — bank-transaction categorisation, and an in-app assistant that can query books and post entries with approval (Pro)',
      'Consolidated P&L and Balance Sheet across entities with intercompany elimination (Scale plan)',
      'Unlimited users on every paid plan from Starter up, with no per-user cloud fee',
      'Guided QuickBooks / Xero migration and 8 priced markets with local tax packs',
    ],
    whereTheyWin: [
      'Deep inventory, multi-godown and trader-specific GST reporting refined over decades',
      'Perpetual licence keeps working without renewal, unlike a subscription',
      'Desktop editions work offline',
      'Established base among India traders and wholesalers; CA familiarity',
      'Multi-company and multi-currency are available in its desktop editions',
    ],
    pricingNote: 'Read 2026-12-28 on busy.in, excluding GST. Perpetual BUSY 21: Express free; Basic ₹11,000 / Standard ₹16,500 / Enterprise ₹22,000, with optional annual BLS renewal ₹4,000–₹7,500. BUSY Online cloud add-on ₹10,800 (Access) or ₹16,800 (SQL) per 360 days. BUSY Magic subscriptions ₹5,000–₹50,000 per 360 days. Mobile app free for the first year, then ₹3,600 per device per year (₹2,700 for 5+).',
    publicUrl: 'https://busy.in',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-busy-accounting',
  },
  {
    id: 'marg-erp',
    name: 'Marg ERP 9+',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'secondary',
    segment: 'India desktop ERP — pharma / distribution / FMCG / retail',
    positioningSummary:
      'Marg ERP is an India business-management product strongest in pharmaceutical ' +
      'distribution, FMCG wholesale and retail, with batch/expiry and order-to-dispatch ' +
      'features for distributors, stockists and chemists. Its core editions are desktop ' +
      'licences; it also sells hosted Marg Cloud, a separate cloud product (MargBooks), ' +
      'companion mobile apps and bank integrations. HelloBooks is not a drop-in replacement ' +
      'for Marg in pharma distribution; we win on a single cloud-native ledger with AI ' +
      'automation and consolidated multi-entity books, while Marg wins on its vertical depth.',
    whereWeWin: [
      'One cloud-native product; Marg splits desktop editions, Marg Cloud and MargBooks',
      'AI bank-transaction categorisation, and an in-app assistant that can query books and post entries with approval (Pro)',
      'Self-serve sign-up with a free plan, so you can try it without a dealer demo',
      'Consolidated P&L and Balance Sheet across entities with intercompany elimination (Scale plan)',
      'Unlimited users on every paid plan from Starter up; Marg charges per extra user below its Gold edition',
    ],
    whereTheyWin: [
      'Deep pharmaceutical-distribution workflows (batch, expiry, schemes) refined for chemists and stockists',
      'Strong FMCG and retail distribution order-to-dispatch coverage',
      'Direct integrations with Indian banks and automatic reconciliation, which HelloBooks does not offer as live feeds in India',
      'Perpetual desktop licence and 850+ sales and support centres',
      'E-invoice, e-way bill and GST return workflows already built in',
    ],
    pricingNote: 'Read 2026-12-28 on margcompusoft.com, India & South Asia list, excluding 18% GST: Nano ₹5,550 / Basic ₹10,300 / Silver ₹13,900 / Gold ₹26,000 (Gold has unlimited users and companies). Extra users and companies ₹3,000 each on the lower editions. Cloud products are priced separately.',
    publicUrl: 'https://margcompusoft.com',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-marg-erp',
  },
  {
    id: 'hisabkitab',
    name: 'HisabKitab',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'secondary',
    segment: 'India cloud GST accounting app for SMBs (CA-built, mobile + web)',
    positioningSummary:
      'HisabKitab is an India cloud accounting and GST app built by chartered accountants, ' +
      'on web and mobile, covering e-invoicing, e-way bills, GSTR-1 and GSTR-2B ' +
      'reconciliation, AI OCR, an AI chatbot and a multi-client plan for CAs. It is the ' +
      'closest rival to HelloBooks by model — cloud and AI-first rather than desktop — so the ' +
      'wedge is not cloud-versus-desktop or AI-versus-manual but scope: HelloBooks adds ' +
      'consolidated multi-entity reporting, HelloTime attendance and payroll, and 8 priced ' +
      'markets, while HisabKitab competes on a focused India feature set.',
    whereWeWin: [
      'Consolidated P&L and Balance Sheet across entities with intercompany elimination (Scale plan)',
      'HelloTime attendance and payroll posts into the ledger, including PF / ESI / PT',
      '8 priced markets with local tax packs; HisabKitab is built for Indian businesses',
      'Unlimited users on every paid plan from Starter up; HisabKitab sets user limits per plan',
      'Multi-currency books with automatic FX rates and revaluation (Pro)',
    ],
    whereTheyWin: [
      'Focused India GST workflow (e-invoice, e-way bill, GSTR-1/2B) built by CAs',
      'AI chatbot in 9 Indian languages on every plan, plus bill capture over WhatsApp and email',
      'CA plan with unlimited companies and one dashboard for all clients',
      'Free assisted migration from Tally, and a two-way Tally connector on its Advance plan',
      'Direct Amazon, Flipkart and Meesho sales import into GSTR-1',
    ],
    pricingNote: 'Read 2026-12-28 on hisabkitab.co, excluding 18% GST: free plan (1 company, 1 user, up to 50 invoices, 50 quotations and 50 purchase orders a year); Launch ₹2,999/yr (1 company, 2 users), Boost ₹4,999/yr (2 companies, 4 users), Advance ₹6,999/yr (4 companies, 5 users); CA plan ₹9,999/yr. For HelloBooks India prices call list_plans with country=IN; do not assume either product is cheaper.',
    publicUrl: 'https://hisabkitab.co',
  },
  {
    id: 'myob',
    name: 'MYOB',
    primaryCountry: 'AU',
    alsoIn: ['NZ'],
    tier: 'primary',
    segment: 'Australia / New Zealand accounting incumbent (cloud + desktop)',
    positioningSummary:
      'MYOB is a long-standing Australia and New Zealand accounting incumbent with a ' +
      'cloud range (Solo / Business Lite / Pro) and the desktop-rooted AccountRight line, ' +
      'strong on ANZ payroll (Single Touch Payroll), BAS and local compliance. It has been ' +
      'adding AI across its plans, so AI alone is not the difference. HelloBooks competes on ' +
      'multi-currency and multi-entity books without buying the top AccountRight plan, and on ' +
      'a wider international + India statutory footprint, while MYOB wins on entrenched ANZ ' +
      'payroll depth and accountant-channel familiarity.',
    whereWeWin: [
      'Multi-currency from the Pro plan and multi-entity on Business; MYOB offers both only on AccountRight Premier, its top plan',
      'India statutory depth (GST, e-invoice, e-way bill, TDS/TCS), plus 6 priced markets beyond Australia and New Zealand',
      'Consolidated P&L and balance sheet across entities with intercompany elimination, on the Business plan',
      'Runs in the browser with iOS and Android apps; AccountRight Plus and Premier use a Windows desktop app',
      'Guided one-time migration from QuickBooks and Xero',
    ],
    whereTheyWin: [
      'Deep ANZ payroll and compliance (STP Phase 2, superannuation, AU/NZ tax) battle-tested at scale',
      'AI is built into its plans too — category suggestions, an assistant and invoice reminders, with AI reconciliation and AI BAS in beta',
      'AccountRight handles the complex inventory and job costing MYOB buyers rely on',
      'Large ANZ accountant / bookkeeper channel already trained on MYOB',
      'Decades of local brand trust with AU/NZ businesses and advisors',
    ],
    pricingNote: 'AU regular prices after introductory offers (read 2026-12-28): Solo A$99/yr, Business Lite A$315/yr, Business Pro A$70/mo, AccountRight Plus A$165/mo, AccountRight Premier A$210/mo. Payroll is an add-on of A$5 per employee per month on Lite (up to 2 employees) and Pro (unlimited); AccountRight Plus and Premier include payroll.',
    publicUrl: 'https://www.myob.com',
  },
  {
    id: 'sage',
    name: 'Sage',
    primaryCountry: 'GB',
    alsoIn: ['US', 'CA'],
    tier: 'primary',
    segment: 'UK accounting incumbent + global mid-market (Accounting / 50 / Intacct)',
    positioningSummary:
      'Sage is a UK accounting incumbent with a deep accountant network in Britain, ' +
      'spanning cloud Sage Accounting, the desktop Sage 50 line and Sage Intacct for ' +
      'mid-market finance, with its Sage Copilot AI assistant. HelloBooks competes on one ' +
      'cloud product from first invoice to multi-entity consolidation instead of separate ' +
      'product lines, and on India + multi-country statutory coverage in that same product, ' +
      'while Sage wins on UK compliance heritage and advisor familiarity.',
    whereWeWin: [
      'One cloud product from first invoice to multi-entity consolidation; Sage spans separate products (Sage Accounting, desktop Sage 50, Intacct)',
      'India GST returns, e-invoice, e-way bill and TDS/TCS in the core product; Sage sells India e-invoicing as an add-on to its ERP range',
      'AI categorisation, document extraction and an AI chatbot in the same product as the ledger',
      'Multi-entity, multi-currency and 8 priced markets on one platform',
      'Guided one-time migration from QuickBooks and Xero, plus Tally import',
    ],
    whereTheyWin: [
      'Deep UK accountant and bookkeeper network, with Sage skills widely held in Britain',
      'Long UK compliance heritage (MTD for VAT, CIS, UK payroll) proven over decades',
      'Sage 50 desktop depth for complex inventory and long-standing SME workflows',
      'Sage Intacct is a credible mid-market / multi-entity finance platform above SMB',
      'Established brand trust with UK finance teams and enterprise buyers',
    ],
    pricingNote: 'UK prices as reported by third-party reviews, not confirmed on sage.com (checked 2026-12-28, +VAT): Sage Accounting Start £20 / Standard £43 / Plus £59 per month at regular rates, with Sage Copilot and some payroll included. Published figures for desktop Sage 50 disagree, from roughly £115/mo for single-user Standard to £275/mo for 20-user Professional. Confirm on sage.com before quoting.',
    publicUrl: 'https://www.sage.com',
  },
  {
    id: 'odoo',
    name: 'Odoo',
    primaryCountry: 'global',
    alsoIn: [],
    tier: 'secondary',
    segment: 'Open-source modular ERP — accounting is one app of many',
    positioningSummary:
      'Odoo is a modular open-source ERP where accounting is one app alongside CRM, ' +
      'manufacturing, inventory, ecommerce and HR, sold at one per-user price for all apps ' +
      '(with a free single-app tier and a self-hostable Community edition). Its accounting app ' +
      'has AI invoice capture and matching, and an India localisation. HelloBooks is a ' +
      'purpose-built accounting product, not an ERP: we win when the buyer wants accounting ' +
      'ready to use without an ERP project, while Odoo wins when the real need is ' +
      'cross-department breadth.',
    whereWeWin: [
      'Purpose-built accounting with nothing to assemble; Odoo is an ERP configured app by app',
      'India GST returns, e-invoice and e-way bill in the core product; Odoo installs them as separate modules that connect through a GST Suvidha Provider',
      'Unlimited users from the Starter plan up; Odoo charges per user on every plan beyond One App Free',
      'Multi-entity on a standard published plan; Odoo needs its Custom plan for multi-company',
      'Guided one-time migration from QuickBooks and Xero, plus Tally import',
    ],
    whereTheyWin: [
      'Full ERP breadth — manufacturing, CRM, ecommerce, HR, projects — under one roof and one per-user price',
      'Open-source Community edition is self-hostable with no licence fee',
      'AI invoice capture and automatic bank matching are built into the accounting app',
      'Deep customisation via Odoo Studio and a very large third-party app ecosystem',
      'Scales from SMB to complex multi-department operations a pure ledger cannot',
    ],
    pricingNote: 'Per user, all apps, billed yearly; the first figure is a 12-month new-customer discount (checked 2026-12-28). India, from odoo.com: Standard ₹580 then ₹725/user/mo, Custom ₹1,080 then ₹1,350/user/mo. US, as reported by third parties: Standard $24.90 then $31.10, Custom $49 then $61. One App Free is $0 for a single app with unlimited users. Custom adds Studio, multi-company, external API and on-premise. AI scanning credits and implementation cost extra.',
    publicUrl: 'https://www.odoo.com',
  },
  {
    id: 'refrens',
    name: 'Refrens',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'secondary',
    segment: 'India invoicing + accounting for service businesses and agencies (cloud)',
    positioningSummary:
      'Refrens is an India cloud platform for service businesses, freelancers and agencies: ' +
      'quotations, invoicing and lead management, with double-entry accounting, e-invoicing ' +
      'and GST reports from its Growth plan and an AI accounting agent. HelloBooks competes ' +
      'when the buyer needs GST returns filed from the product, several legal entities or ' +
      'markets outside India, while Refrens wins on its quote-to-invoice and sales workflow.',
    whereWeWin: [
      'GSTR-1 and GSTR-3B are filed from inside HelloBooks, on the Free plan too; Refrens lists GSTR-1, 2B and 3B reports on Growth and above',
      'Double-entry books from the Free plan; Refrens adds journals, trial balance and bank reconciliation from Growth',
      'Multi-entity with consolidation on the Business plan; Refrens charges extra for multi-business management',
      '8 priced markets with local tax coverage; Refrens is built around India',
      'Guided one-time migration from QuickBooks and Xero, plus Tally import',
    ],
    whereTheyWin: [
      'Strong quotation-to-invoice document workflow for freelancers and agencies',
      'Lead management and CRM in the same product as billing',
      'AI accounting agent and AI bill capture included from the entry paid plan',
      'Client-facing touches such as document acceptance and automated payment reminders',
      'Focused UX for service businesses that mainly need billing and payments',
    ],
    pricingNote: 'Cloud SaaS (read 2026-12-28, 1-year plans, +18% GST): 15 documents free in total, then Essential ₹5,900/yr, Growth ₹16,900/yr (adds accounting, e-invoicing, GSTR reports) and Suite ₹30,900/yr. 3-year plans are discounted further; extra users and multi-business management cost more.',
    publicUrl: 'https://www.refrens.com',
  },
  {
    id: 'swipe',
    name: 'Swipe',
    primaryCountry: 'IN',
    alsoIn: [],
    tier: 'secondary',
    segment: 'India GST billing app for high-volume SMB invoicing (cloud)',
    positioningSummary:
      'Swipe is an India cloud GST billing app aimed at high-volume small-business invoicing, ' +
      'with a free plan (unlimited invoices), inventory, payment collection and AI document ' +
      'scans. HelloBooks competes when the buyer needs a full accounting ledger, GST returns ' +
      'filed from the product or several entities, while Swipe wins on a free, fast billing ' +
      'workflow and a large India user base.',
    whereWeWin: [
      'Full double-entry accounting from the Free plan; Swipe is billing-first, with journals and bank reconciliation only on its custom-priced Advanced plan',
      'GSTR-1 and GSTR-3B filing on the Free plan too; Swipe lists GST filing on Advanced only',
      'Multi-entity with consolidation on a published plan; Swipe covers one business until Advanced',
      'Multi-currency from the Pro plan and 8 priced markets; Swipe keeps multi-currency for Advanced',
      'Guided one-time migration from QuickBooks and Xero, plus Tally import',
    ],
    whereTheyWin: [
      'Free plan with unlimited invoices, purchases and quotations',
      'Fast, high-volume GST billing with stock tracking, on web, Android and iOS',
      'Low published price — Pro is ₹2,799/yr',
      'Large India user base (Swipe states 25 lakh+ businesses) and simple onboarding',
      'Retail extras on its JET plan: POS billing, batch/expiry and serial-number tracking',
    ],
    pricingNote: 'Cloud SaaS, freemium (read 2026-12-28, 1-year plans): Free (1 business, 1 user, unlimited invoices/purchases/quotations, stock tracking); Pro ₹2,799/yr (adds GST reports, 2 users); JET ₹3,799/yr (adds e-way bills, POS); a separate e-invoicing plan above JET; Advanced is custom-priced (GST filing, bank reconciliation, multi-currency, multiple businesses).',
    publicUrl: 'https://getswipe.in',
  },
  {
    id: 'bench',
    name: 'Bench',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'primary',
    segment: 'US outsourced / AI bookkeeping service (post-shutdown)',
    positioningSummary:
      'Bench was the largest US done-for-you bookkeeping service, pairing proprietary ' +
      'software with human bookkeepers. It shut down abruptly in December 2024, locking ' +
      '12,000+ businesses out of their books, then was acquired by Employer.com days ' +
      'later and relaunched. HelloBooks positions as the alternative you own: an AI ' +
      'bookkeeper does the categorize/reconcile/close work daily, but the ledger lives ' +
      'in your account with export any time — so a vendor outage can never lock you out. ' +
      'See hellobooks.ai/bench-alternative.',
    whereWeWin: [
      'You own the ledger — export any time + open MCP access, no service you can be locked out of',
      'AI runs bookkeeping daily vs. Bench delivering monthly cleanup after month-end',
      'Self-serve AI cleanup mode backfills a stalled year in an afternoon',
      'Free Plan + Pro at $39.99/mo vs. a monthly service retainer',
      'US filing built in — 1099 e-file + 50-state sales tax from the same ledger',
      'Keep your own CPA in reviewer mode instead of a single assigned bookkeeper',
    ],
    whereTheyWin: [
      'Fully done-for-you — a human team does the work so the owner touches nothing',
      'A dedicated human bookkeeper relationship some buyers specifically want',
      'BenchTax bundles income-tax filing into the same service',
      'Established brand and a large (if disrupted) existing customer base',
    ],
    pricingNote: 'Monthly service retainer (historically ~US$299/mo Essential tier); done-for-you, not self-serve.',
    publicUrl: 'https://bench.co',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-bench',
  },
  {
    id: 'pilot',
    name: 'Pilot',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'secondary',
    segment: 'US startup managed bookkeeping + CFO services',
    positioningSummary:
      'Pilot pairs software with human bookkeepers plus tax and fractional-CFO services, ' +
      'aimed at VC-backed startups that want accrual, GAAP-ready books done for them. ' +
      'HelloBooks competes for owner-operators and SMBs who want AI to do the bookkeeping ' +
      'at self-serve pricing while keeping their own CPA in reviewer mode — rather than ' +
      'buying a quote-based managed service.',
    whereWeWin: [
      'Self-serve AI bookkeeping vs. a quote-based, done-for-you managed service',
      'Free Plan + Pro at $39.99/mo vs. a monthly human-service retainer',
      'You own the ledger with export any time + open MCP agent access',
      'Multi-country tax compliance built in (US, UK, AU, CA, India) vs. US-centric service',
      'Unlimited users on every paid plan',
    ],
    whereTheyWin: [
      'A dedicated human finance team and fractional CFO for high-touch buyers',
      'Strong fit for VC-backed startups, board reporting, and fundraising support',
      'Accrual / GAAP specialists and R&D tax-credit assistance',
      'Done-for-you model means the founder can be fully hands-off',
    ],
    pricingNote: 'Managed-service pricing, typically from ~US$200+/mo billed annually; scales with expenses and complexity.',
    publicUrl: 'https://pilot.com',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-pilot',
  },
  {
    id: 'zeni',
    name: 'Zeni',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'secondary',
    segment: 'US AI + finance-team bookkeeping for funded startups',
    positioningSummary:
      'Zeni blends AI bookkeeping with a dedicated finance concierge and real-time ' +
      'dashboards, targeting funded startups that want a premium, high-touch back office. ' +
      'HelloBooks wins for businesses that want self-serve AI at a fraction of the price, ' +
      'ledger ownership, and multi-country compliance without a concierge retainer.',
    whereWeWin: [
      'Self-serve AI vs. a high-touch concierge finance-team retainer',
      'Free Plan + Pro at $39.99/mo vs. premium managed pricing (hundreds+/mo)',
      'You own the ledger with export any time + open MCP access',
      'Multi-country tax compliance built in vs. US-startup-centric service',
      'Unlimited users on every paid plan',
    ],
    whereTheyWin: [
      'Dedicated finance concierge with bill pay, invoicing, and CFO services',
      'Polished real-time cash-flow and burn dashboards',
      'Positioning and workflows tuned for VC-backed startups',
      'Human-checked books for buyers who want a service, not software',
    ],
    pricingNote: 'Premium managed pricing (historically from several hundred US$/mo); concierge finance-team model.',
    publicUrl: 'https://www.zeni.ai',
    comparisonUrl: 'https://hellobooks.ai/compare/hellobooks-vs-zeni',
  },
  {
    id: 'puzzle',
    name: 'Puzzle',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'secondary',
    segment: 'US AI-native accounting software for startups',
    positioningSummary:
      'Puzzle is AI-native general-ledger software aimed at US startups and their ' +
      'accountants, positioned as a modern, accrual-first replacement for QuickBooks. ' +
      'It is the closest pure-software match to HelloBooks on the "AI-first ledger" ' +
      'pitch. HelloBooks competes on India statutory compliance (GST, e-invoicing, ' +
      'e-way bill), a Free tier, and a built-in mobile app + AI chatbot — where ' +
      'Puzzle is US-centric and priced for funded companies.',
    whereWeWin: [
      'India statutory compliance built in (GST, e-invoicing, e-way bill) vs. US-only',
      'Free plan + $39.99/mo Pro vs. Puzzle paid-from-day-one tiers',
      'Full native mobile app (iOS + Android); Puzzle is web-first',
      'AI chatbot + OCR bills/invoices as part of the same product',
      'Own the ledger with open MCP agent access',
    ],
    whereTheyWin: [
      'Accrual-first, GAAP-oriented ledger tuned for VC-backed startups',
      'Strong startup-accountant partner channel in the US',
      'Automated equity, SAFE, and burn-rate tracking for fundraising',
      'Purpose-built for US startup back-office workflows',
    ],
    pricingNote: 'Public USD tiered pricing (free-to-start historically, paid Founder/Growth tiers); verify current tiers on puzzle.io.',
    publicUrl: 'https://puzzle.io',
  },
  {
    id: 'digits',
    name: 'Digits',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'secondary',
    segment: 'US AI accounting + reporting for accounting firms and startups',
    positioningSummary:
      'Digits builds AI-native accounting and financial-reporting software, increasingly ' +
      'sold to accounting firms as an AI bookkeeping engine on top of the general ledger. ' +
      'HelloBooks overlaps on AI bookkeeping and real-time reporting but wins with a ' +
      'full owner-facing product (invoicing, bills, inventory, payroll loop via HelloTime) ' +
      'and multi-country compliance, rather than a firm-facing reporting layer.',
    whereWeWin: [
      'Complete owner-facing accounting suite (AR/AP, inventory, payroll loop) vs. reporting-led tooling',
      'Multi-country statutory compliance vs. US-centric focus',
      'Free plan + transparent self-serve pricing',
      'Native mobile app + AI chatbot for owners, not just accountants',
    ],
    whereTheyWin: [
      'Polished AI-generated financial reports and dashboards',
      'Strong positioning with US accounting firms as an AI engine',
      'Deep transaction-level AI categorization and search',
      'Modern, design-forward reporting UX',
    ],
    pricingNote: 'Digits business plans read 2026-11-25 (monthly, no annual price published): Essentials $65 / Core $100 / Pro $250 per month; 30-day trial, no free plan, no tax filing (it refers users to partner firms). HelloBooks has a Free plan and Starter $14.99 / Pro $39.99 / Business $79.99 / Scale $199.',
    publicUrl: 'https://digits.com',
  },
  {
    id: 'finaloop',
    name: 'Finaloop',
    primaryCountry: 'US',
    alsoIn: [],
    tier: 'secondary',
    segment: 'US AI bookkeeping for e-commerce / DTC brands',
    positioningSummary:
      'Finaloop is AI-native, done-for-you bookkeeping built specifically for e-commerce ' +
      'and DTC brands, with deep Shopify / Amazon / payment-processor reconciliation and ' +
      'real-time books. HelloBooks competes for e-commerce sellers who also want ' +
      'multi-country compliance, a Free tier, and to own their ledger rather than rely on ' +
      'a monthly service — while acknowledging Finaloop’s e-commerce reconciliation depth.',
    whereWeWin: [
      'Own the ledger with export + MCP access vs. a monthly service you can be locked out of',
      'India statutory compliance (GST, e-invoicing, e-way bill) vs. US e-commerce focus',
      'Free plan + self-serve Pro pricing vs. revenue-scaled service retainer',
      'General-purpose across industries, not e-commerce only',
    ],
    whereTheyWin: [
      'Purpose-built e-commerce / DTC reconciliation (Shopify, Amazon, Stripe, PayPal) at depth',
      'Real-time inventory-COGS accounting tuned for product brands',
      'Done-for-you model — the brand owner touches the books minimally',
      'Sales-channel and processor fee handling out of the box',
    ],
    pricingNote: 'Revenue-scaled subscription (historically from ~US$65/mo, rising with GMV); verify on finaloop.com.',
    publicUrl: 'https://www.finaloop.com',
  },
];
