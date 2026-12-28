/**
 * Static about + changelog content for the public MCP resources.
 * No customer data — purely marketing copy and release notes.
 */

export const ABOUT_MARKDOWN = `# HelloBooks

HelloBooks is an AI-native, agentic accounting platform that automates bookkeeping for small businesses, accountants, and CPA firms across 187 public country hubs. The 8 priced/fully curated markets (AU, IN, UK, US, CA, AE, SG, NZ) keep detailed pricing and compliance rows; the wider catalog exposes local currency, vocabulary, rate-card, and country-hub support.

## What it does

- **Agentic accounting (USP)** — AI takes accounting actions with human approval: reconciliation, categorization, journal posting, document Q&A, voice queries.
- **AI auto-categorization** — 95%+ accuracy on bank feed transactions, industry/turnover/materiality-aware, with human-in-the-loop review.
- **Multi-jurisdiction tax intelligence** — Tax-aware categorization out of the box in 4 jurisdictions: India (TDS 194-series + GST CGST/SGST/IGST/RCM + TCS 206C), UK (VAT + CIS DRC + MTD), Australia (GST + no-ABN PAYG 47% + LCT + WET), UAE (5% VAT + 9% CT + Free Zone splits).
- **Compliance** — Live: India GST e-invoicing + e-way bills + GSTR-1/2A/2B/3B/6/7/8/9 + ITC-04 + TDS/TCS; UK MTD VAT (HMRC-recognised) + CIS + RTI; US 1099-NEC/MISC + multi-state sales tax + W-9; Australian BAS (GST) preparation + Simpler BAS codes + TPAR; UAE FTA VAT. Return *preparation* is live for Canada GST/HST + T4 and Singapore IRAS GST F5. On the roadmap: direct lodgement/e-filing for AU (STP Phase 2 + SBR), CA (CRA), SG (IRAS), plus NZ GST and UAE Corporate Tax.
- **Integrations** — Plaid bank feeds (US), Stripe, Razorpay, PayPal, Tally sync, Shopify, Amazon Seller, and guided one-time migration/import from QuickBooks, Xero, Zoho Books and Wave (import, not a live two-way sync), plus HelloTime, HelloGrowth CRM, Google Drive, OneDrive/SharePoint, and Upwork.
- **Multi-entity** — Manage multiple legal entities under one organization with consolidated P&L / Balance Sheet and intercompany elimination.
- **Industry modules** — POS (cloth retail, mandi, generic), Real Estate / Projects, Manufacturing (BOM, Work Orders, Shop Floor, QC, Subcontracting), Warehouse (multi-location, bins/zones, RMA, barcode-scan), TimeX payroll & attendance.
- **Mobile** — Full-featured iOS and Android apps with mileage tracker (IRS-compliant logs).

## Plans

- **Free** — up to 200 transactions in total (a lifetime cap — the count doesn't reset each year), free AI credits included to get started (one-time — they never refill; when they run out, AI automation pauses and the books keep working; upgrade to get more AI credits), 1 live bank feed, 2 users, 1 company. India includes Tally sync and unlimited GST return filing. The 200 is NOT one pooled bucket — each document type has its own cap (25 invoices, 25 bills, 25 quotations, 25 purchase orders, 25 delivery challans, 25 sales orders, 50 bank transactions), so a business that only raises invoices stops at 25 with 175 of the allowance untouchable. Quote the table, not just the 200.
- **Starter** — sold in all 8 priced markets (India included since 7 Dec 2026). Unlimited transactions, 7,500 AI credits/month, unlimited users, 3 bank connections, advanced inventory (lot/batch + multi-warehouse), 1 company.
- **Pro** — 15,000 AI credits/month, AI auto-categorization (95%+ accuracy), unlimited bank connections, roles & permissions for every user, GST filing (GSTR-1/3B/9) + e-invoicing, Tally sync. Covers 1 company.
- **Business** — 50,000 AI credits/month, multi-entity management across subscribed entities, 3-way matching (PO/Bill/GRN), cohort & retention analytics, sandbox environment, API access, dedicated success manager. Covers 1 company.
- **Scale** — sold in all 8 priced markets (US $199/mo, $999/yr after the yearly offer; India ₹4,169/mo, ₹49,999/yr with NO yearly offer — that year is priced at about twelve monthly payments). 150,000 AI credits/month, unlimited companies, manufacturing (BOM, work orders, MRP), warehouse depth (bins, waves, FEFO), higher API limits, custom development, named implementation lead.
- **Invoicing** — INDIA ONLY, ₹1,199 a year, billed yearly only (owner, 9 Dec 2026). A standalone answer to Zoho Invoice / Zoho Billing for someone whose job is raising invoices rather than keeping books, so it sits OFF the Free → Scale ladder: \`compare_plans\`, \`recommend_plan\` and \`estimate_annual_cost\` do not model it, and it has no price outside India. Unlimited quotes and GST-compliant invoices, local languages and tax laws, up to 3 users, multi-currency, automated payment reminders, custom templates and workflows, detailed GST reports. Four of the twelve published lines (projects & timesheets, self-service customer portal, custom domains, progress invoicing) are owner-authored and NOT backed by the product repos — \`list_plans\` mirrors the page, the voice pack deliberately does not speak them, and no agent should promise them.
- **Partner Program** (\`cpa\` plan id) — free to join. Resell standard Pro/Business plans to clients and earn a wholesale discount that grows with status (Bronze 5% → Platinum 20%). Partner Points: Pro client = 1 pt, Business client = 4 pts. Apply at hellobooks.ai/partner-program/apply.
- **Warehouse Add-on** — $9/mo per entity, stackable on any paid plan.
- **Manufacturing Add-on** — $14/mo per entity, stackable on any paid plan.
- **Credit packs** — pay-as-you-go top-ups (Boost / Power / Mega / Ultra: 5,000 / 15,000 / 50,000 / 150,000 credits) that stack on any paid plan (Starter, Pro, Business). Not available on Free — Free users upgrade for more AI credits.

### Price lock

**12-month price lock** — once a business subscribes, its rate is guaranteed for 12 months; any change after that is notified in advance (published on hellobooks.ai/pricing).

### The yearly offer and extra companies

**The yearly offer differs by market: 50% off in the US until 31 January 2027, 30% off in India until 31 December 2026, and 30% off in the other six priced markets with no published end date** (checked against hellobooks.ai/pricing on 28 Dec 2026). It covers Pro, Business and Scale, except Scale in India, whose year is priced at about twelve monthly payments. Starter has no standing offer. The \`annual\` figure \`list_plans\` returns is ALREADY discounted and \`anchorAnnual\` is the yearly list price it came off, so never apply the percentage again: US Pro is $199 a year, down from $399. Do not confuse the offer with "save X% by paying yearly", which compares the yearly charge against 12× monthly and is larger (US Pro saves ~59% that way). \`list_plans\` returns the live rate for each market; trust it over this page.

**Companies (legal entities)** — one subscription covers one company on Starter, Pro and Business; Scale is unlimited. One extra company costs ₹1,499/yr (₹249/mo) in India, $99/yr ($9.99/mo) in the US and other USD markets, £65/yr (£9.99/mo) in the UK, 100/yr (9.99/mo) in Singapore and New Zealand, 100/yr (7.50/mo) in Canada and Australia, and AED 265/yr (AED 19/mo) in the UAE, each in local currency. In India only, adding companies also deepens the yearly offer: one extra earns 30% (this is how Starter gets it), two or more earn 38%, and it stops there. Call \`estimate_annual_cost\` with \`companies\` to price a specific shape.

> HelloCPA Practice Management is a SEPARATE product at https://practice.hellobooks.ai — \$9.99/user/month, free up to 2 users. It is not surfaced by \`list_plans\` here because this MCP covers hellobooks.ai. Mention it if an agent asks about practice management, tax prep workflow, or running a CPA / CA firm end-to-end.

Free plan has an annual invoice turnover cap per entity (IN ₹40 lakh / US \$100K / GB £90K / AU A\$75K / CA C\$30K / NZ NZ\$60K / SG S\$1M / AE AED 375K). Above the cap the entity must move to Pro or Business. Bank-feed total and cash receipts do not count toward the cap. Call \`free_tier_eligibility\` to check a specific business.

Prices are localized for 8 priced regions, and since 9 Dec 2026 every one of them is billed in its own currency — INR, USD, CAD, GBP, AUD, AED, SGD, NZD. One-off AI credit packs are the exception: they have no local rail and are charged in USD everywhere except the US and India. Other supported country hubs return the USD/default list price with fallback metadata while books and reports use the local country currency. See \`list_plans\`, \`list_credit_packs\`, and \`free_tier_eligibility\` tools.

## Where this MCP fits

This server exposes **public, read-only** product information so AI agents can answer questions about HelloBooks accurately rather than relying on stale web snippets. It does not access customer books, transactions, invoices, bills, bank feeds, payroll runs, GST returns, or any other tenant-scoped data.

### When to use the authenticated MCP server instead

If the agent needs to read or act on **a specific customer's** books, transactions, invoices, bills, bank feed, payroll, GST/VAT/BAS returns, or any other tenant-scoped data, this public server is the wrong endpoint. Route those calls to the **authenticated HelloBooks MCP server**, which lives in the private \`AI-MCP-Hellobooks\` repo and requires the customer to be signed in to HelloBooks Auth-V3. The authenticated server enforces per-tenant access, audit logging, and rate limits per the customer's plan; it is also the home of the read-only Shopify connector and other partner-integration tools.

Heuristic: if the question mentions a customer name, account, ledger, specific invoice, bill, return, or "my / our books", you want the authenticated server. If the question is about HelloBooks as a product (pricing, integrations, country support, compliance capabilities, competitor comparison), you want this server.

The exposed surface area:

- **Plans, pricing, features**: \`list_plans\`, \`list_credit_packs\`, \`free_tier_eligibility\`, \`partner_program_info\`, \`practice_management_info\`, \`list_integrations\`, \`list_features\`, \`list_feature_categories\`, \`feature_search\`.
- **Country + compliance**: \`country_support\`, \`compliance_capabilities\`, \`compliance_deadlines\`, \`list_tax_rates\`, \`lookup_tax_rate\`, \`local_payment_methods\`.
- **Positioning + comparison**: \`list_competitors\`, \`compare_books_to_hellobooks\`, \`estimate_migration_effort\`.
- **Content discovery**: \`list_articles\`, \`list_videos\`.
- **Services**: \`list_services\` (done-for-you bookkeeping, tax, UK compliance, UAE VAT/corporate tax, CPA staffing).
- **AI assistant capabilities**: \`how_ai_assistant_helps\`.
- **Analyzers** (paste a trial balance / P&L / journal export and get findings): \`analyze_trial_balance\`, \`analyze_balance_sheet\`, \`analyze_profit_loss\`, \`analyze_journal_variance\`, \`analyze_qbo_journal_cleanup\`, \`analyze_qbo_journal_anomalies\`, \`analyze_xero_journal_cleanup\`, \`analyze_xero_journal_anomalies\`.
- **Resources**: \`hellobooks://about\`, \`hellobooks://changelog\`, \`hellobooks://feature-catalog\`, \`hellobooks://capabilities\`, \`hellobooks://comparison/{competitor-id}\`, \`hellobooks://ebook/{ebook-id}\`.
- **Catalog JSON feeds** at \`https://agents.hellobooks.ai/catalog/<slug>.json\` for plans, features, integrations, competitors, compliance-deadlines, countries, tax-rates, capabilities, payment-methods, articles, videos, free-tier-thresholds, partner-program, and practice-management — for agents that prefer plain HTTP.

## Links

- Website: https://hellobooks.ai
- Pricing: https://hellobooks.ai/pricing
- Integrations: https://hellobooks.ai/integration
- Warehouse add-on: https://hellobooks.ai/warehouse
- Manufacturing add-on: https://hellobooks.ai/manufacturing
- Changelog: https://hellobooks.ai/changelog
- Status: https://hellobooks.ai/status
`;

export interface ChangelogEntry {
  date: string; // YYYY-MM-DD
  title: string;
  category: 'feature' | 'fix' | 'improvement' | 'compliance';
  description: string;
}

/**
 * Last 50 changelog entries — kept in sync with /changelog on the marketing site.
 *
 * Federation note: replace with a fetch from
 *   https://hellobooks.ai/api/public/changelog?limit=50
 * once the marketing backend ships that endpoint.
 */
export const CHANGELOG: ChangelogEntry[] = [
  { date: '2026-12-28', title: 'Yearly offer and cost estimates match the site again', category: 'fix',
    description: 'estimate_annual_cost applied a fixed 30% yearly offer after the US moved to 50%, so it quoted US Pro at $279 a year instead of the published $199 (Business $559 instead of $399, Scale $1,393 instead of $999). The rate is now read from each market\'s published price. Also matched to hellobooks.ai: one subscription covers one company (not four on Pro and Business), current extra-company prices, the 38% rate for extra companies in India only, and the fallback prices used when the live feed is unreachable.' },
  { date: '2026-12-28', title: 'how_munimji_helps renamed to how_ai_assistant_helps', category: 'improvement',
    description: 'The in-app AI is now called simply the AI assistant, so how_munimji_helps is deprecated in favour of how_ai_assistant_helps (same arguments, same answer). The old name still works and now returns deprecated: true with a deprecationNote. It will keep working for at least one minor release and 90 days, and will only be removed in a major version.' },
  { date: '2026-12-14', title: 'Free e-book: The Intelligent Ledger — How AI Is Rewiring Fintech', category: 'feature',
    description: "New resource hellobooks://ebook/the-intelligent-ledger returns the free 77-page e-book by Harnish Shah as markdown: a summary, four headline figures each with its source (fintech revenue $504–650bn in 2025; AI-in-fintech spending $17.7–31.1bn; 3 in 4 UK financial firms using AI; $1.5–2tn fintech revenue forecast for 2030 as an upper scenario), the 17-chapter contents, the author bio, and free PDF and EPUB links on hellobooks.ai/ebooks/ai-in-fintech (live since 1 Dec 2026). list_articles and feature_search also find it (tags: ebook, ai in fintech, fintech market). The resource carries the book's disclosure that the author co-founded HelloBooks, and states that it is not financial advice." },
  { date: '2026-12-10', title: 'India repriced with Starter and Invoicing rungs; 30% off every yearly plan; local currency in all 8 markets (1.9.0)', category: 'improvement',
    description: "PRICING, all verified against the live hellobooks.ai/api/feed/pricing.json rather than unreleased site code. INDIA REPRICED AND NOW SELLS STARTER (Web-Fire v13, founder-approved 'HelloBooks India Pricing vs Hisab Kitab' workbook of 6 Dec 2026): Starter ₹419/mo · ₹2,499/yr is new and is the Most Popular rung there; Pro ₹499 → ₹999/mo with a ₹5,999 yearly list; Business ₹1,999 → ₹1,669/mo and its yearly list fell ₹19,999 → ₹9,999; Scale ₹4,999 → ₹3,339/mo and ₹49,999 → ₹39,999/yr (via ₹19,999 — see below). Yearly is the headline in India and monthly is ~2× the yearly-equivalent; prices still exclude GST. 30% OFF EVERY YEARLY PLAN, IN EVERY MARKET (owner, 8 Dec 2026), taken off the yearly LIST price each market authored — not off 12× monthly. So list_plans' `annual` is now the CHARGED yearly figure and a new `anchorAnnual` carries the list price it came off (0 = that tier is not discounted there): US Pro $399 → $279, Business $799 → $559, Scale $1,990 → $1,393; Canada C$300/450/1,800 → C$210/315/1,260; Australia A$300/500/1,250 → A$210/350/875; the UAE AED 645/860/2,015 → AED 451/602/1,411; India ₹5,999/9,999 → ₹4,199/6,999. Monthly prices are untouched. Scale joined the offer on 9 Dec in every market EXCEPT India, where the owner raised Scale's year to ₹39,999 on 10 Dec — about twelve monthly payments (12 × ₹3,339 = ₹40,068) — precisely because the ~50% saving the old ₹19,999 advertised does not exist on that rung; India's other rungs keep their offer, which runs to 31 December 2026; Starter is excluded everywhere because its yearly offer is earned by adding a second company. EXTRA COMPANIES: every paid plan includes a set number of legal entities (Starter 1, Pro 4, Business 4, Scale unlimited) and each extra one is charged on top — ₹1,499/yr in India, $99/yr in the US and other USD markets, C$75 / A$75 in Canada and Australia, AED 160 in the UAE, and 99/yr in the UK, Singapore and New Zealand (only India's figure was set by hand; the US/CA/AU/AE ones follow the site's 25%-of-Pro rule; the UK/SG/NZ ones were derived while those markets were on the USD list and were not re-derived when they left it, so they are charged as published — £99, not 25% of the £200 UK Pro list. Each price carries its provenance as `basis`). Extra companies also deepen the yearly offer to 38% from two extras up, and the ladder stops there. TOOLS: list_plans gains a `yearlyOffer` block (the rate, which tiers and markets it covers, the included-company counts, the extra-company price and the deeper rates) so an agent cannot mistake the charged figure for the list one or double-discount it; estimate_annual_cost gains a `companies` input and prices extra companies, the deepened rate and the yearly-vs-monthly saving separately. The Free plan's 200-transaction cap is now published as the per-document-type table it actually is (25 invoices, 25 bills, 25 quotations, 25 purchase orders, 25 delivery challans, 25 sales orders, 50 bank transactions) — quoting '200 transactions' alone overstates Free for a business that only raises one kind of document. PLANS: users are unlimited from Starter up (the old 'up to 5 users' line was stale) and advanced inventory moved down from Business to Starter. The voice knowledge pack states the yearly offer, its end date in India, and the company allowances. LOCAL CURRENCY IN ALL EIGHT MARKETS: the UK, Singapore and New Zealand left the USD list on 9 Dec (site commit f5b6fafb8) and now publish GBP / SGD / NZD — UK Starter £10/100, Pro £20/200 list and £140 charged, Business £25/250 → £175, Scale £65/650 → £455; Singapore S$15/150, S$30/300 → S$210, S$50/500 → S$350, S$130/1,300 → S$910; New Zealand NZ$15/150, NZ$30/300 → NZ$210, NZ$45/450 → NZ$315, NZ$120/1,200 → NZ$840. A previous draft of this entry held them in USD because the change was unreleased. So every priced region now bills in its own currency, and supported_currencies says so; one-off credit packs remain on the USD rail everywhere except the US and India, which is the one place plan currency and pack currency differ. The site states the precondition plainly — Auth-V3 must carry PricingByCountry + currency_options for each newly live country at exactly these amounts — so this catalog mirrors the published price and billingParity records that it is not independent proof of what checkout charges. NEW RUNG: Invoicing, India only, ₹1,199 a year billed yearly only, off the Free → Scale ladder (so compare_plans, recommend_plan and estimate_annual_cost do not model it) and carrying a new `annualOnly` flag so a monthly figure of 0 can never be read as free. Four of its twelve published feature lines are owner-authored and not backed by the product repos; list_plans mirrors the page, and the voice pack deliberately does not speak them." },
  { date: '2026-12-04', title: 'Local-currency pricing for Canada, Australia and the UAE (1.8.0)', category: 'improvement',
    description: 'PRICING: Canada, Australia and the UAE leave the US USD ladder and bill in their own currency, matching the live local-currency rail on hellobooks.ai (Stripe currency_options / PricingByCountry; AU pilot 2026-11-27, CA + AE 2026-11-30, numbers from the owner’s 2026-12-02 local-currency sheet). Monthly / annual per plan: Canada C$15/150 Starter, C$30/300 Pro, C$45/450 Business, C$180/1,800 Scale; Australia A$15/150, A$30/300, A$50/500, A$125/1,250; UAE AED 40/400, AED 75/645, AED 95/860, AED 205/2,015 (UAE annual is capped, not 10× monthly). India (INR), the US, UK, Singapore and New Zealand are unchanged — the UK, Singapore and New Zealand stay on the USD list, which is what they are charged. One-time AI credit packs have no local-currency rail, so Canada, Australia and the UAE keep packs in USD even though their plans now bill locally. BILLING ACCURACY: supported_currencies now reports the currency each region is actually charged in — the UK, Singapore and New Zealand show USD billing with GBP/SGD/NZD books, so billingCurrencies is {USD, INR, CAD, AUD, AED}, not all eight books currencies. billingParity stays empty: every priced region now advertises the currency it is charged in. No tool, catalog or feature change beyond pricing and currency.' },
  { date: '2026-11-27', title: 'Sync with hellobooks.ai of 25–27 Nov 2026 (1.7.0)', category: 'improvement',
    description: 'Mirrors the marketing-site PRs of the last two days. PRICING: CA, GB, AU, AE, SG and NZ moved onto the US five-tier USD ladder (Starter $14.99 / Pro $39.99 / Business $79.99 / Scale $199 per month; $149 / $399 / $799 / $1,990 per year; credit packs $4.99 / $12.99 / $29.99 / $69.99) — Web-Fire v12 (2026-11-23) — so these markets now show, and are charged, the same USD list as the US and gain Starter and Scale. India is unchanged in price (Pro ₹499, Business ₹1,999, Scale ₹4,999, ex-GST) but its strikethrough anchors are gone; India does not sell Starter. Local-currency price lists for ~236 countries exist on the site (#1395) but are switched off and are not published here. PLANS: Starter now has unlimited transactions (the old 200-a-year cap is gone); Pro builds on Starter; API access and multi-entity moved to Business; GST filing and Tally are India-only bullets; markets without a live bank-feed provider (all but US, CA, GB) say bank statement import; per-country bullets (local tax lines, US free onboarding and customization) are published through featuresByCountry. NEW TOOL: list_services (+ /catalog/services.json) for done-for-you bookkeeping, tax-return, UK compliance, UAE VAT / corporate-tax and CPA-staffing services in the US, UK, CA, UAE, NZ and AU. VIDEOS: list_videos now covers the 193-video registry with real upload dates, durations and hellobooks.ai/videos watch-page links, with a limit parameter. COMPETITORS: refreshed with regular US list prices read 2026-11-25 (QuickBooks $38 / $85 / $140 / $340, Xero $27 / $59 / $97, Zoho Books $20 / $50 / $70 / $150, Wave Pro $19, Digits $65 / $100 / $250); promos are not counted. billingParity is now empty — no market advertises a price other than what checkout charges.' },
  { date: '2026-11-17', title: 'Eight new advisory tools (1.6.0)', category: 'feature',
    description: 'Added check_integration (does HelloBooks work with a named bank/app?), next_deadlines (time-aware "what filing is due next?"), recommend_plan (lowest-priced tier that covers stated needs), estimate_annual_cost (first-year TCO from list prices), compare_plans (side-by-side tier diff), supported_currencies (billing vs books currency), explain_term (curated accounting/tax glossary), and onboarding_support (the India/US 1:1 onboarding offer). All read-only; all reuse live-fed pricing where relevant.' },
  { date: '2026-11-17', title: 'MCP Prompts primitive', category: 'feature',
    description: 'The server now advertises the prompts capability with four curated one-click flows that wrap the tools: which_plan_for_me, compare_to_competitor, whats_due_next, and integration_and_payments_check. Prompts are listed on the protocol surface (prompts/list) and in the discovery files (catalog.json, llms.txt, llms-full.txt).' },
  { date: '2026-11-17', title: 'Discovery, freshness and safety surface', category: 'improvement',
    description: 'Added /llms-full.txt (long-form LLM grounding), /.well-known/security.txt (RFC 9116 disclosure contact), a telemetry-privacy transparency doc, a source-URL reachability validator (offline shape test + scheduled check), a per-tool response-size budget guard, and a golden-answer eval suite that locks the answers agents actually get.' },
  { date: '2026-10-28', title: 'Live sitemap index blog federation and India Scale tier sync', category: 'improvement',
    description: 'Updated blog discovery to seamlessly parse sitemap indexes (supporting the migrated /sitemap/blog.xml feed). Synced India Scale pricing (₹4,999/mo, ₹49,999/yr) into baked fallback and live federation.' },
  { date: '2026-10-21', title: 'Tier alignment and compliance claim audit', category: 'fix',
    description: 'Aligned multi-entity management, 3-way matching, and API access to the Business tier. Removed external GSP vendor naming from e-invoicing features in favour of direct IRP/GSTN integration. Marked Gusto payroll integration live.' },
  { date: '2026-10-17', title: 'Free plan transaction cap is lifetime (never resets); Tally on India Free', category: 'fix',
    description: 'Reflecting founder decision of 2026-10-17: the Free plan 200-transaction cap is a lifetime total that never resets (enforced by Auth-V3 Limits.TransactionsLifetime = 200). Starter keeps its 200/year annual transaction cap. Tally integration sync is included on Free for Indian businesses.' },
  { date: '2026-09-30', title: 'Free and Starter transaction caps clarified', category: 'fix',
    description: 'Free and Starter now publish annualTransactionLimit: 200. That 200 is the annual ledger transaction cap, not an AI-credit allowance and not AI-categorized transactions. Free continues to publish no AI-credit number; Starter keeps 7,500 AI credits/month while also carrying the 200 annual transaction cap.' },
  { date: '2026-09-30', title: 'Free plan AI credits are one-time, never refill', category: 'fix',
    description: 'Mirroring the HelloBooks decision of 2026-09-30: Free-plan AI credits are a one-time starting allowance and never refill. Paid plans keep a monthly allowance. Free users get more AI only by upgrading; credit packs are paid-plan only. Free AI still publishes no number (monthlyAiCredits: null plus aiCreditsNote).' },
  { date: '2026-09-29', title: 'Free plan: upgrade for more AI credits; packs are paid-plan only', category: 'fix',
    description: 'Mirroring the HelloBooks decision of 2026-09-29: Free-plan users cannot buy AI credit packs (the backend refuses top-ups on Free). Free includes free AI credits (no number); when they run out, AI automation pauses and the books keep working — upgrade to get more AI credits. Paid plans can also top up (India: recharge) with Boost, Power, Mega or Ultra packs. The Free aiCreditsNote, list_credit_packs, and discovery copy now say so.' },
  { date: '2026-09-28', title: 'Free plan AI is "free AI credits included", no number', category: 'fix',
    description: 'Mirroring the hellobooks.ai decision of 2026-09-28: the Free plan publishes no AI credit number. list_plans returns monthlyAiCredits: null for Free plus an aiCreditsNote (superseded 2026-09-29: Free cannot buy packs). Paid plans keep their numbers. The feed parser now accepts null instead of rejecting the whole pricing feed. Supersedes the 2026-07-10 and 2026-06-08 Free figures below.' },
  { date: '2026-09-23', title: 'Five-rung plan ladder — Starter and Scale added; baked prices resynced to the website', category: 'fix',
    description: 'list_plans now returns all five rungs. Starter ($14.99/mo, $149/yr, 7,500 credits) and Scale ($199/mo, $1,990/yr, 150,000 credits) were missing entirely since the founder’s 2026-09-02 five-rung decision, because the plan catalog had no entry for them and the live pricing federation can only overlay prices onto tiers that already exist — so no redeploy could surface them. Both are sold in the US only today and return an empty price list for other markets rather than a US figure in the wrong currency. The baked fallback prices were also stale in four regions and are now resynced to Web-Fire pricingConfig.ts on main: US Pro $20 → $39.99 and Business $80 → $79.99; CA Pro C$26 → C$22.99 and Business C$104 → C$91.99; GB Pro £16 → £14.99 and Business £64 → £59.99; AE Pro AED 74 → AED 65 and Business AED 294 → AED 260. India, Australia, Singapore and New Zealand already matched and are unchanged.' },
  { date: '2026-09-09', title: 'Complete sitemap and LLM catalog discovery', category: 'fix',
    description: 'Sitemap and llms.txt now link every registered public catalog feed, including free-tier thresholds, the Partner Program, and practice management. Freshness guidance distinguishes runtime pricing and blog refreshes from release-based catalog updates.' },
  { date: '2026-09-07', title: 'Competitor catalog accuracy corrections', category: 'fix',
    description: 'Public MCP PR #79 corrected unsupported competitor claims and removed QuickBooks from India competitor positioning.' },
  { date: '2026-08-19', title: 'Automatic blog discovery from the marketing sitemap', category: 'improvement',
    description: 'Public MCP PR #71 added on-demand background federation of blog articles from hellobooks.ai/sitemap.xml, with a one-hour cache and bundled fallback. Newly published blog posts no longer require a catalog redeploy.' },
  { date: '2026-07-30', title: 'Pricing v4 — every region except India repriced to 2×; permanent anchor removed', category: 'improvement',
    description: 'Mirroring Web-Fire PR #672: all non-India regions move to 2× — the old strikethrough anchor becomes the real price — and the permanent anchor is dropped (list_plans now returns anchorMonthly: 0 outside India). US Pro $9.99 → $20/mo ($200/yr), US Business $39.99 → $80/mo ($800/yr); CA C$26/C$104, GB £16/£64, AU A$30/A$120, AE AED 74/AED 294, SG S$26/S$104, NZ NZ$32/NZ$128. Annual is now 10× monthly (2 months free) instead of the old ~17%-off pattern. INDIA IS UNCHANGED by founder decision — ₹499 Pro / ₹1,999 Business with anchors intact. AI credit packs, credit allowances, and the Partner Program are unaffected.' },
  { date: '2026-07-10', title: 'Catalog accuracy refresh — Free tier credit figure (superseded 2026-09-28: Free publishes no number)', category: 'fix',
    description: 'Free plan corrected to 2,500 AI credits/month (the catalog had mirrored an older 5,000 figure). Pro stays 15,000, Business 50,000, Partner Program unlimited. The same refresh fixed the feature count (96 → 152), marked US multi-state sales tax live, removed integrations that do not ship (Yodlee, FreshBooks), added the Nova Scotia HST 14% rate, and corrected the credit-pack figures on the discovery surface. All pricing mirrors Web-Fire pricingConfig.ts on main.' },
  { date: '2026-06-12', title: 'HelloCPA Practice Management info tool', category: 'feature',
    description: 'New practice_management_info MCP tool exposes the standalone HelloCPA Practice Management product on practice.hellobooks.ai — per-user pricing ($9.99/user/month US, free up to 2 users + 10 clients, 90-day trial). US shipped; 7 other markets roadmap. Distinct from the Partner Program. Same data at /catalog/practice-management.json.' },
  { date: '2026-06-12', title: 'Partner Program info tool', category: 'feature',
    description: 'New partner_program_info MCP tool exposes the Partner Program status ladder (Bronze 5% at 25 pts / Silver 10% at 75 / Gold 15% at 300 / Platinum 20% at 1,000+), points math (Pro = 1 pt/mo, Business = 4 pts/mo), and a current-status projector that accepts either explicit points or a client-book split. Same data at /catalog/partner-program.json.' },
  { date: '2026-06-12', title: 'Business tier returns; CPA SKU becomes Partner Program', category: 'feature',
    description: 'Mirroring Web-Fire PR #514: Business re-introduced as the 4th tier (50,000 cr/mo @ $39.99/mo, $399/yr, $79.99 anchor — sized at ~4× Pro to match Partner Points math). The retired flat "$59.99/mo + $4.99/client + 10% commission" CPA SKU is gone; the `cpa` plan id now resolves to the free Partner Program (Bronze 5% → Platinum 20% wholesale discount, Pro=1pt / Business=4pts). HelloCPA Practice Management is a separate product at practice.hellobooks.ai — not surfaced by list_plans.' },
  { date: '2026-06-12', title: 'Free-tier turnover gate tool', category: 'feature',
    description: 'New free_tier_eligibility MCP tool exposes the Doc 80 invoice-turnover caps (IN ₹40 lakh / US $100K / GB £90K / AU A$75K / CA C$30K / NZ NZ$60K / SG S$1M / AE AED 375K). Agents can now answer "is my business eligible for HelloBooks Free?" without guessing. Same data available at /catalog/free-tier-thresholds.json.' },
  { date: '2026-06-12', title: 'Sitemap-discovered articles', category: 'improvement',
    description: 'list_articles + the articles catalog feed grew from 41 hand-curated entries to 886 (curated flagship content + 845 bulk-imported from hellobooks.ai/sitemap.xml). AI agents asking "do you have a blog about X?" now hit ~95% of the marketing site instead of ~5%.' },
  { date: '2026-06-12', title: 'Public MCP credit federation', category: 'improvement',
    description: 'list_plans monthlyAiCredits and list_credit_packs credits now flow from the live hellobooks.ai/api/feed/pricing.json with baked fallback — so AI agents see canonical credit numbers without waiting on a redeploy.' },
  { date: '2026-06-08', title: 'AI credit ×10 display scale (Free figure superseded 2026-09-28)', category: 'improvement',
    description: 'Doc 19 v2 display scale now consistent across product, marketing, and MCP: Free 5,000 / Pro 15,000 / CPA unlimited credits per month; packs Boost 5,000 / Power 15,000 / Mega 50,000 / Ultra 150,000. Per-credit prices ÷10 — total value unchanged. (Superseded: the Free allowance was later reduced to 2,500 credits/month — see the 2026-07-10 entry.)' },
  { date: '2026-06-07', title: 'JSON catalog feeds', category: 'feature',
    description: 'Every public MCP catalog is now reachable as plain HTTP JSON at agents.hellobooks.ai/catalog/<slug>.json (plans, features, integrations, competitors, compliance-deadlines, countries, tax-rates, capabilities, payment-methods, articles, videos) — for agents that prefer fetch over MCP transport.' },
  { date: '2026-05-22', title: 'Live pricing federation + credit packs', category: 'improvement',
    description: 'Public MCP plans now overlay live prices and feature bullets from hellobooks.ai/api/feed/pricing.json, with baked fallback for resilience. New tool list_credit_packs exposes the pay-as-you-go Boost/Power/Mega/Ultra packs in 8 regional currencies.' },
  { date: '2026-05-18', title: 'MCP feature catalog parity with website', category: 'improvement',
    description: 'Public MCP now mirrors the full 96-feature marketing catalog. New tools: list_features, list_feature_categories. New resource: hellobooks://feature-catalog. Warehouse + Manufacturing add-on tiers added to list_plans.' },
  { date: '2026-05-16', title: 'AP automation sprint complete', category: 'feature',
    description: '19-PR sprint: 3-way matching FSM, approval SLA tracking, vendor bank safeguards, AP safety sprint hardening, bill activity timeline, audit drift fixes.' },
  { date: '2026-05-13', title: 'AU + IN Stock Transfer with e-Way Bill', category: 'compliance',
    description: 'Inter-warehouse stock transfers with auto e-Way Bill generation (IN) and proper GST handling.' },
  { date: '2026-05-08', title: 'Shopify MCP tools (read-only)', category: 'feature',
    description: '8 new MCP tools for connections, orders, payouts in the authenticated MCP server.' },
  { date: '2026-05-05', title: 'Mobile drawer + bell-icon re-enabled', category: 'feature',
    description: 'Notifications drawer and unread bell now visible in mobile main app.' },
  { date: '2026-05-02', title: 'Shopify integration kickoff', category: 'feature',
    description: 'Started 13-card backlog for Shopify App Store partner integration.' },
  { date: '2026-04-28', title: 'PII envelope encryption (AKV1)', category: 'improvement',
    description: 'All sensitive tokens now encrypted at rest using Azure Key Vault envelope pattern.' },
  { date: '2026-04-22', title: 'AU BAS pre-fill v2', category: 'compliance',
    description: 'Improved G1/1A/1B mapping accuracy for cash-basis filers.' },
  { date: '2026-04-15', title: 'GSTR-1 JSON export', category: 'compliance',
    description: 'Direct GSTR-1 JSON download in GSTN portal format.' },
  { date: '2026-04-08', title: 'HelloGrowth CRM beta', category: 'feature',
    description: 'Native CRM with deals + pipeline linked to invoices.' },
  { date: '2026-04-01', title: 'Multi-entity dashboard', category: 'feature',
    description: 'Switch between companies and view consolidated reports.' },
  { date: '2026-03-25', title: '3-way matching (PO/Bill/GRN)', category: 'feature',
    description: 'Business plan: automatic 3-way match with variance flagging.' },
  { date: '2026-03-18', title: 'STP Phase 2 reporting', category: 'compliance',
    description: 'Disaggregated income types and country codes for AU payroll.' },
  { date: '2026-03-10', title: 'HMRC MTD production approval', category: 'compliance',
    description: 'Recognised by HMRC for live MTD VAT submissions.' },
  { date: '2026-03-01', title: 'AI credit packs', category: 'feature',
    description: 'Boost / Power / Mega / Ultra one-time credit packs in 8 currencies.' },
];
