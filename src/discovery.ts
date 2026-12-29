/**
 * Self-describing HTTP discovery surface for agents.hellobooks.ai.
 *
 * Before this module, the host served only /health, /info, and the MCP transport
 * at /mcp. AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended,
 * Bytespider, etc.) that hit the bare origin got a 404 and never indexed the
 * server — losing every citation opportunity in ChatGPT Search, Perplexity,
 * Claude, Gemini, Brave, You, Kagi.
 *
 * This module generates a full set of cross-bot discovery artifacts, all
 * derived from the same tool / resource / changelog data the MCP server already
 * exposes, so they can never drift from what /mcp actually serves:
 *
 *   GET /                            HTML landing + JSON-LD SoftwareApplication + ItemList
 *   GET /.well-known/agent.json      A2A protocol agent card (Google A2A spec)
 *   GET /.well-known/ai-plugin.json  OpenAI plugin manifest (legacy ChatGPT discovery)
 *   GET /.well-known/mcp.json        MCP discovery hint for crawlers that probe it
 *   GET /mcp/server-card             MCP Server Card (also /.well-known/mcp/server-card.json)
 *   GET /llms.txt                    llmstxt.org index for LLM grounding
 *   GET /openapi.json                Minimal OpenAPI 3.1 describing /mcp
 *   GET /catalog.json                Machine-readable tool + resource catalog
 *   GET /changelog.json              Recent catalog changes (mirrors hellobooks://changelog)
 *   GET /sitemap.xml                 Sitemap with <lastmod> per entry
 *   GET /robots.txt                  AI-bot allow-list, sitemap pointer
 *   GET /feed.xml                    RSS 2.0 of recent catalog changes
 *
 * Freshness model: every endpoint advertises `Last-Modified` derived from the
 * most-recent changelog entry. Cache-Control is `public, max-age=900,
 * stale-while-revalidate=86400` — bots see fresh data within 15 minutes of any
 * deploy that touches the catalog, edge stays warm for a day if the origin is
 * slow. Static-by-construction: no runtime state, safe to cache at any tier.
 */

import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/sdk/types.js';
import { CHANGELOG } from './data/about.js';
import { EBOOKS, ebookResourceName, ebookUri } from './data/ebooks.js';
import type { CatalogFeedDescriptor } from './catalogFeeds.js';
// Single source of truth for the server version lives in server.ts. Importing it
// here (instead of re-declaring a literal) prevents the discovery surface from
// drifting behind the MCP handshake version, as it had at 0.7.0 vs 1.5.0.
import { SERVER_VERSION } from './server.js';
import { PUBLIC_API_PATHS } from './apiCatalog.js';
import { AGENT_CATALOG } from './data/agentCatalog.js';
import { SUPPORTED_COUNTRIES } from './data/supportedCountries.js';
import { PROMPTS } from './prompts/index.js';

const DEFAULT_BASE_URL = 'https://agents.hellobooks.ai';
const MARKETING_BASE_URL = 'https://hellobooks.ai';
const DEVELOPER_PORTAL_URL = 'https://developer.hellobooks.ai/';
const DEVELOPER_DOCS_URL = 'https://developer.hellobooks.ai/docs/overview';
const GITHUB_REPO_URL = 'https://github.com/Meru-Fin-Tech/HelloBooks-MCP-Public';
const SERVER_NAME = 'hellobooks-public';
/** Reverse-DNS name used by the MCP registry (server.json) and the server card. */
const SERVER_REGISTRY_NAME = 'io.github.Meru-Fin-Tech/hellobooks-public';
const CONTACT_EMAIL = 'hello@hellobooks.ai';

/** Process start as a deploy-time fallback for Last-Modified. */
const DEPLOY_TIME = new Date();

export function getBaseUrl(): string {
  const raw = process.env.HELLOBOOKS_MCP_BASE_URL ?? DEFAULT_BASE_URL;
  return stripTrailingSlashes(raw);
}

function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value[end - 1] === '/') end--;
  return value.slice(0, end);
}

/** Returns the most-recent changelog entry date (YYYY-MM-DD) or deploy time. */
export function getCatalogLastModified(): Date {
  const top = CHANGELOG[0];
  if (top?.date) {
    const d = new Date(top.date + 'T00:00:00Z');
    if (!Number.isNaN(d.getTime())) return d;
  }
  return DEPLOY_TIME;
}

// ---------------------------------------------------------------------------
// Tool catalog metadata
// ---------------------------------------------------------------------------
//
// Mirrors the tools registered in src/server.ts. Kept here as plain metadata so
// every discovery endpoint can iterate the same list. If a tool is added to
// server.ts it must be added here too; the smoke test in test/discovery.test.ts
// asserts the count matches the registered MCP tool count.

export interface ToolMeta {
  name: string;
  title: string;
  summary: string;
  category: 'pricing' | 'integrations' | 'compliance' | 'features' | 'content' | 'search';
  marketingUrl: string;
}

/**
 * Deprecated tool aliases: still registered on the server so existing
 * integrations keep working, but intentionally omitted from every public
 * discovery surface (TOOL_CATALOG, catalog.json, llms.txt, /api/catalog.json)
 * so new callers use the current name.
 *   how_munimji_helps -> how_ai_assistant_helps  ("Munimji" brand retired)
 */
export const DEPRECATED_TOOL_ALIASES: ReadonlySet<string> = new Set(['how_munimji_helps']);

export const TOOL_CATALOG: readonly ToolMeta[] = [
  {
    name: 'list_plans',
    title: 'List HelloBooks pricing plans',
    summary:
      'HelloBooks plan tiers (Free, Starter, Pro, Business, Scale, the India-only yearly-billed Invoicing rung, the free Partner Program, plus Warehouse and Manufacturing add-ons) with local prices for 8 priced regions and USD/default fallback pricing for other supported country hubs. Each yearly price is the charged figure, already net of the yearly offer (the rate differs by market), alongside the list price it came off, the companies each tier includes and what an extra one costs. A subscribed rate is locked for 12 months. Live-federated from hellobooks.ai/api/feed/pricing.json.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'recommend_plan',
    title: 'Recommend a HelloBooks plan',
    summary:
      'Recommends the lowest-priced eligible tier (Free → Starter → Pro → Business → Scale) for a business, scored against stated needs and expected transaction volume, with a full ranked breakdown and local pricing. Heuristic over published feature bullets, not a quote.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'estimate_annual_cost',
    title: 'Estimate first-year cost',
    summary:
      'Itemized first-year total cost of ownership from HelloBooks’ own published prices: plan (annual or monthly), extra companies beyond the ones the tier includes, stackable add-ons, and one-time AI credit packs, in the local currency, with the annual-vs-monthly billing saving. Yearly quotes already carry the yearly offer. An estimate, not a quote.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'compare_plans',
    title: 'Compare two plans',
    summary:
      'Side-by-side diff of two HelloBooks tiers (e.g. Pro vs Business): monthly + annual price and the delta, AI credit allowance, transaction limits, and the features shared vs unique to each. Live-fed pricing; feature diff over published bullets.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'supported_currencies',
    title: 'Supported currencies',
    summary:
      'Which currencies HelloBooks bills and keeps books in — all 8 priced regions check out in their own currency (the UK, Singapore and New Zealand since 9 December 2026), other supported countries are billed in USD while their books run locally, and one-off AI credit packs are charged in USD outside the US and India. Grouped by currency, or per country.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'migration_checklist',
    title: 'Migration checklist & timeline',
    summary:
      'A phased, best-practice plan for moving to HelloBooks from QuickBooks/Xero/Tally/others: 7 ordered phases (plan → export → clean → set up → import → reconcile → cutover) with steps, a day-range each, and the country-specific tax-setup step. Complements estimate_migration_effort.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'get_sandbox_info',
    title: 'Try it / sandbox & API',
    summary:
      'How to try or connect HelloBooks from an AI agent: the no-auth public MCP (works today) and the OAuth company API with an India sandbox and the authenticated MCP for a customer’s own books.',
    category: 'integrations',
    marketingUrl: `${MARKETING_BASE_URL}/mcp`,
  },
  {
    name: 'onboarding_support',
    title: 'Onboarding & support',
    summary:
      'The paid 1:1 onboarding offer (India ₹5,000 / US $300 for 10 hours, India/US only), what it covers, the always-included basic support, and the separate done-for-you migration service per country.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'list_credit_packs',
    title: 'List HelloBooks AI credit packs',
    summary:
      'One-time pay-as-you-go AI credit top-ups (Boost 5,000, Power 15,000, Mega 50,000, Ultra 150,000 credits). Stack on any paid plan; not available on Free (upgrade for more AI credits). Live-federated pricing.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/pricing`,
  },
  {
    name: 'list_integrations',
    title: 'List integrations',
    summary:
      'Banks, payments, payroll, time tracking, shipping, accounting sync, ecommerce, CRM, storage. Includes Plaid, Stripe, Razorpay, PayPal, Tally, Shopify, and guided one-time migration/import from QuickBooks, Xero, Zoho Books and Wave.',
    category: 'integrations',
    marketingUrl: `${MARKETING_BASE_URL}/integration`,
  },
  {
    name: 'check_integration',
    title: 'Check a specific integration',
    summary:
      'Deterministic "does HelloBooks work with <bank/app/service>?" answer. Matches a named provider (Stripe, HDFC, Shopify, QuickBooks, …) against the integrations catalog and returns a supported yes/no with rollout status, or the closest suggestions.',
    category: 'integrations',
    marketingUrl: `${MARKETING_BASE_URL}/integration`,
  },
  {
    name: 'country_support',
    title: 'Country support matrix',
    summary:
      'Features available per supported country across 187 country hubs, with detailed rows for AU, IN, UK, US, CA, AE, SG, NZ, MU and TH.',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/global`,
  },
  {
    name: 'compliance_capabilities',
    title: 'Compliance capabilities',
    summary:
      'Supported compliance frameworks for a country (BAS, STP, GST, MTD, 1099, GSTR, e-invoicing, CIS) with version and certification info.',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/global`,
  },
  {
    name: 'feature_search',
    title: 'Free-text feature search',
    summary:
      'Free-text search across plans, integrations, country features, compliance frameworks, competitor positioning, deadlines, payment methods, published articles, India HSN/SAC codes, and help-centre guides.',
    category: 'search',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'search_docs',
    title: 'Search the help knowledge base',
    summary:
      'Free-text search over the HelloBooks support knowledge base — how-to guides and help articles on using the product. Returns ranked passages with the doc title, section heading, a snippet and a citable hellobooks.ai/docs URL.',
    category: 'search',
    marketingUrl: `${MARKETING_BASE_URL}/docs/knowledge-base`,
  },
  {
    name: 'search_hsn',
    title: 'HSN / SAC code & GST rate lookup',
    summary:
      'Look up India GST HSN (goods) and SAC (service) codes by code or description, with the GST rate for each. A curated common-codes set, not the full statutory HSN master.',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/tools/hsn-code-search`,
  },
  {
    name: 'list_competitors',
    title: 'Competitor positioning',
    summary:
      'Competitor entries (QuickBooks, Xero, FreshBooks, Wave, Zoho Books, Tally, MYOB, Sage, Odoo, India rivals Vyapar/BUSY/Marg/HisabKitab/Refrens/Swipe, AI-native rivals Puzzle/Digits/Finaloop, and managed-service players Bench/Pilot/Zeni) with where HelloBooks wins, where the competitor wins, and pricing notes.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}/compare`,
  },
  {
    name: 'compliance_deadlines',
    title: 'Statutory filing deadlines',
    summary:
      'When statutory returns and payroll filings are due, per country. IN (GSTR-1/3B/9/9C, CMP-08, Form 24Q, Form 16, PF ECR, ESI), AU (BAS, STP, Super), GB (VAT MTD, RTI, SA), US (1099, W-2, 941/940), CA (T4, GST/HST), SG (GST F5/F8), NZ (GST101A), AE (VAT 201).',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/global`,
  },
  {
    name: 'explain_term',
    title: 'Explain an accounting term',
    summary:
      'Plain-language definitions of accounting, tax and compliance terms (accrual, GSTR-3B, input tax credit, P&L, reconciliation, BAS, 1099, …) scoped to bookkeeping and the IN/UK/AU/US/CA regimes HelloBooks serves, with related terms.',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/global`,
  },
  {
    name: 'next_deadlines',
    title: 'Upcoming statutory deadlines',
    summary:
      'Time-aware "what is due next?" — upcoming statutory filings sorted soonest-first with a computed next-due date and days-until, filterable by country and a days window. Dates rotate annually; confirm against each authority source.',
    category: 'compliance',
    marketingUrl: `${MARKETING_BASE_URL}/global`,
  },
  {
    name: 'local_payment_methods',
    title: 'Local payment methods',
    summary:
      'Local bank-rail and wallet methods for invoice collection, B2B AP, and contractor payouts (UPI, BACS, FPS, PayID, BPAY, ACH, RTP, Zelle, PayNow, FAST, GIRO, etc.) with rail speed and HelloBooks support level.',
    category: 'integrations',
    marketingUrl: `${MARKETING_BASE_URL}/integration`,
  },
  {
    name: 'list_features',
    title: 'Full feature catalog',
    summary:
      'Full HelloBooks marketing feature catalog (152 features across 13 categories). Filter by category, tier, status, marketed flag, or substring.',
    category: 'features',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'list_feature_categories',
    title: 'Feature categories',
    summary:
      '13 feature categories (Core Accounting, Invoicing, Banking, Reports, Tax & Compliance, Inventory, Warehouse, Manufacturing, AI, Integrations, Mobile, Operations, Industry Modules) with per-category counts by status.',
    category: 'features',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'list_articles',
    title: 'List published articles',
    summary:
      'Published articles on hellobooks.ai — head-to-head compare pages and curated flagship blog posts. Filter by country, tag or free-text query.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}/blog`,
  },
  {
    name: 'list_videos',
    title: 'List product videos',
    summary:
      'HelloBooks product videos (homepage demo + feature walkthroughs) and the official @hellobooksai YouTube channel link. Live-indexed from the channel via the YouTube Data API when configured, otherwise the curated catalog.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}`,
  },
  {
    name: 'search_videos',
    title: 'Search product videos',
    summary:
      'Search the @hellobooksai video catalog by keyword or topic (e.g. "import bank statements", "GST accounting", "invoicing tutorial"), ranked by title/topic/description/tag match.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}`,
  },
  {
    name: 'list_social_posts',
    title: 'List LinkedIn social posts',
    summary:
      'HelloBooks.ai LinkedIn company-page posts, mirrored for agent discovery — each with its LinkedIn permalink, the matching hellobooks.ai page, and (when promoted) the blog article. Filter by topic, tag, country or free-text query.',
    category: 'content',
    marketingUrl: 'https://www.linkedin.com/company/hellobooksai/posts/',
  },
  {
    name: 'search_social_posts',
    title: 'Search LinkedIn social posts',
    summary:
      'Search HelloBooks.ai LinkedIn company-page posts by keyword or topic, ranked by title/topic/excerpt/tag match. Returns the LinkedIn permalink and matching hellobooks.ai page for each hit.',
    category: 'content',
    marketingUrl: 'https://www.linkedin.com/company/hellobooksai/posts/',
  },
  {
    name: 'get_video_details',
    title: 'Get one video',
    summary:
      'Full metadata for one HelloBooks video by YouTube id or marketing watch-page slug — title, description, category, publish date, duration, tags, watch/embed URLs, thumbnail and watch page.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}`,
  },
  {
    name: 'get_latest_videos',
    title: 'Latest product videos',
    summary:
      'The most recently published HelloBooks videos, newest first — live from the @hellobooksai channel when configured, otherwise the newest in the curated catalog.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}`,
  },
  {
    name: 'list_channels',
    title: 'List YouTube channels',
    summary:
      'All 6 official HelloBooks YouTube channels — the main @hellobooksai channel plus country-specific channels for the USA, India, UK, Australia and UAE — with how many videos are indexed from each.',
    category: 'content',
    marketingUrl: `${MARKETING_BASE_URL}`,
  },
  {
    name: 'list_services',
    title: 'List done-for-you services',
    summary:
      'Fixed-price done-for-you bookkeeping, tax-return, UK compliance, UAE VAT / corporate-tax and CPA-staffing services by market (US, UK, CA, AE, NZ, AU). Separate from the software plans.',
    category: 'pricing',
    marketingUrl: `${MARKETING_BASE_URL}/bookkeeping-services`,
  },
  {
    name: 'how_ai_assistant_helps',
    title: 'How HelloBooks & its AI assistant help your business',
    summary:
      'Describe your business in your own words and get a mapped capability answer — which HelloBooks software features fit, and what the AI assistant does on its own (autonomous) vs with your one-click approval (e.g. AI categorization, document OCR, find-and-match, invoicing by chat). Spans setup, sales, purchases, banking, tax, reports, inventory, payroll, and multi-entity.',
    category: 'features',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'industry_bookkeeping_faq',
    title: 'Industry bookkeeping guide',
    summary:
      'How to keep the books for a specific industry, from the same 103-industry catalog HelloBooks uses to provision a chart of accounts: costing method, inventory mode, revenue recognition, specialized/mandatory accounts, KPIs, and seven FAQ sections (chart of accounts, revenue recognition, costing & inventory, tax & compliance, reports & KPIs, common mistakes, getting started). Match by id, name substring or free-text business description.',
    category: 'features',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'list_industries',
    title: 'List supported industries',
    summary:
      'The 103 supported industries (the HelloBooks chart-of-accounts catalog), each with id, name, sector and offered-in countries. Filter by sector, country or free-text query; companion to industry_bookkeeping_faq.',
    category: 'features',
    marketingUrl: `${MARKETING_BASE_URL}/features`,
  },
  {
    name: 'search',
    title: 'Search the public knowledge base',
    summary:
      'Retrieval entry point required by the OpenAI connector contract. Searches every public catalog (plans, integrations, country features, compliance frameworks, deadlines, payment methods, competitors, features, articles) and returns citable document ids with titles and hellobooks.ai URLs.',
    category: 'search',
    marketingUrl: `${MARKETING_BASE_URL}/mcp`,
  },
  {
    name: 'fetch',
    title: 'Fetch one public knowledge document',
    summary:
      'Companion to `search` in the OpenAI connector contract. Resolves a document id (e.g. plan:pro, deadline:IN:gstr-3b, competitor:xero) into the full document text plus the public URL to cite.',
    category: 'search',
    marketingUrl: `${MARKETING_BASE_URL}/mcp`,
  },
  ...[
    ['free_tier_eligibility', 'Free tier eligibility', 'Check the country-specific free-plan eligibility thresholds.'],
    ['partner_program_info', 'Partner program', 'Partner program tiers, benefits, points and discounts.'],
    ['practice_management_info', 'Practice management', 'HelloCPA practice management capabilities and product guidance.'],
    ['analyze_qbo_journal_cleanup', 'QuickBooks journal cleanup', 'Analyze an uploaded journal CSV for imbalance and duplicates.'],
    ['analyze_qbo_journal_anomalies', 'QuickBooks journal anomalies', 'Analyze round-number journal anomalies in a supplied CSV.'],
    ['analyze_xero_journal_cleanup', 'Xero journal cleanup', 'Analyze supplied Xero journal data for cleanup issues.'],
    ['analyze_xero_journal_anomalies', 'Xero journal anomalies', 'Find anomalies in a supplied Xero journal CSV.'],
    ['analyze_journal_variance', 'Journal variance', 'Compare supplied journal amounts across periods.'],
    ['compare_books_to_hellobooks', 'Compare books', 'Map supplied accounting data to HelloBooks capabilities.'],
    ['estimate_migration_effort', 'Migration effort', 'Estimate migration work from supplied accounting exports.'],
    ['analyze_trial_balance', 'Trial balance analysis', 'Analyze a supplied trial balance CSV.'],
    ['analyze_profit_loss', 'Profit and loss analysis', 'Analyze a supplied profit and loss CSV.'],
    ['analyze_balance_sheet', 'Balance sheet analysis', 'Analyze a supplied balance sheet CSV.'],
    ['list_tax_rates', 'Tax rate catalog', 'List published tax rates by country, plus the 16 default tax codes HelloBooks sets up for Canadian companies.'],
    ['lookup_tax_rate', 'Tax rate lookup', 'Find a published tax-rate reference.'],
    ['list_accountants', 'Accountant directory', 'Search all published accountants with full public details and pagination.'],
    ['get_accountant', 'Full accountant profile', 'Retrieve every published field of a firm profile by slug.'],
    ['list_api_catalog', 'All APIs', 'Search public endpoints, MCP tools and authenticated accounting API documentation.'],
    ['authenticated_surface', 'Authenticated MCP & API surface', 'See what sits behind HelloBooks sign-in: authenticated MCP tools by domain, and REST API resources with their operations and OAuth scopes.'],
  ].map(([name, title, summary]) => ({ name, title, summary, category: 'content' as const, marketingUrl: MARKETING_BASE_URL })),
];

const RESOURCE_CATALOG = [
  { uri: 'hellobooks://about', name: 'About HelloBooks', mimeType: 'text/markdown' },
  { uri: 'hellobooks://changelog', name: 'HelloBooks Changelog', mimeType: 'application/json' },
  { uri: 'hellobooks://feature-catalog', name: 'HelloBooks Feature Catalog', mimeType: 'application/json' },
  { uri: 'hellobooks://capabilities', name: 'HelloBooks AI Assistant Capability Knowledge Base', mimeType: 'application/json' },
  { uri: 'hellobooks://comparison/quickbooks', name: 'HelloBooks vs QuickBooks', mimeType: 'text/markdown' },
  { uri: 'hellobooks://comparison/xero', name: 'HelloBooks vs Xero', mimeType: 'text/markdown' },
  { uri: 'hellobooks://comparison/zoho-books', name: 'HelloBooks vs Zoho Books', mimeType: 'text/markdown' },
  { uri: 'hellobooks://comparison/tally', name: 'HelloBooks vs Tally', mimeType: 'text/markdown' },
  ...EBOOKS.map((b) => ({ uri: ebookUri(b), name: ebookResourceName(b), mimeType: 'text/markdown' })),
] as const;

/**
 * Prompt catalog for the discovery surface — name, description and argument
 * names of each curated MCP prompt. Derived from the single prompt registry in
 * src/prompts so the discovery surface never drifts from what /mcp serves.
 */
export const PROMPT_CATALOG = PROMPTS.map((p) => ({
  name: p.name,
  description: p.description,
  arguments: Object.keys(p.argsSchema),
}));

// ---------------------------------------------------------------------------
// Discovery generators
// ---------------------------------------------------------------------------

const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};
function escapeXml(s: string): string {
  return s.replaceAll(/[&<>"']/g, (c) => ESCAPE_MAP[c]);
}
function escapeHtml(s: string): string {
  return s.replaceAll(/[&<>"']/g, (c) => ESCAPE_MAP[c]);
}

/**
 * Landing HTML — minimal, no JS, no external assets so it's fast to crawl and
 * cheap to ship from the Express process. Carries two JSON-LD blocks:
 *   1. SoftwareApplication for the MCP server itself
 *   2. ItemList of every exposed tool (each item is a SoftwareApplication too)
 *
 * Bots like Perplexity, Bing/Copilot and Google AI Overviews use JSON-LD to
 * generate structured citations.
 */
export function generateLandingHtml(): string {
  const baseUrl = getBaseUrl();
  const lastMod = getCatalogLastModified();
  const toolItems = TOOL_CATALOG.map(
    (t, i) => `      {
        "@type": "ListItem",
        "position": ${i + 1},
        "item": {
          "@type": "SoftwareApplication",
          "name": ${JSON.stringify(t.title)},
          "applicationCategory": "BusinessApplication",
          "operatingSystem": "Any",
          "description": ${JSON.stringify(t.summary)},
          "url": "${baseUrl}/catalog.json#tool-${t.name}",
          "sameAs": ${JSON.stringify(t.marketingUrl)}
        }
      }`,
  ).join(',\n');

  const jsonLd = `{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      "@id": "${baseUrl}/#mcp-server",
      "name": "HelloBooks Public MCP Server",
      "alternateName": "${SERVER_NAME}",
      "applicationCategory": "BusinessApplication",
      "applicationSubCategory": "AI Agent",
      "operatingSystem": "Any",
      "softwareVersion": "${SERVER_VERSION}",
      "description": "Public read-only Model Context Protocol server exposing HelloBooks plan pricing, integrations, country support, compliance frameworks, statutory deadlines, payment methods, competitor positioning, feature catalog, articles, and product videos. For AI agents (Claude, ChatGPT, Cursor, Windsurf, Cline, Gemini) to ground answers about HelloBooks in live, authoritative data.",
      "url": "${baseUrl}/",
      "downloadUrl": "${baseUrl}/mcp",
      "softwareHelp": "${MARKETING_BASE_URL}/mcp",
      "codeRepository": "${GITHUB_REPO_URL}",
      "license": "https://opensource.org/licenses/MIT",
      "dateModified": "${lastMod.toISOString()}",
      "publisher": {
        "@type": "Organization",
        "name": "HelloBooks",
        "url": "${MARKETING_BASE_URL}",
        "email": "${CONTACT_EMAIL}"
      },
      "offers": {
        "@type": "Offer",
        "price": "0",
        "priceCurrency": "USD",
        "availability": "https://schema.org/InStock"
      }
    },
    {
      "@type": "ItemList",
      "@id": "${baseUrl}/#tool-list",
      "name": "HelloBooks MCP Tools",
      "numberOfItems": ${TOOL_CATALOG.length},
      "itemListElement": [
${toolItems}
      ]
    }
  ]
}`;

  const toolRows = TOOL_CATALOG.map(
    (t) => `      <tr>
        <td><code>${escapeHtml(t.name)}</code></td>
        <td>${escapeHtml(t.title)}</td>
        <td>${escapeHtml(t.summary)}</td>
      </tr>`,
  ).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <!-- Google Search Console ownership for the agents.hellobooks.ai property (HTML-tag method). -->
  <meta name="google-site-verification" content="_l6D7myYhIZU-FIDTlxwA9_fF0IoybVjiRqlxQEFS3o">
  <title>HelloBooks Public MCP — agents.hellobooks.ai</title>
  <meta name="description" content="Public read-only Model Context Protocol (MCP) server for HelloBooks. Exposes ${TOOL_CATALOG.length} tools and ${RESOURCE_CATALOG.length} resources so AI agents can ground answers about HelloBooks pricing, integrations, compliance, and features in live data.">
  <link rel="canonical" href="${baseUrl}/">
  <link rel="alternate" type="application/json" href="${baseUrl}/catalog.json" title="HelloBooks MCP Catalog">
  <link rel="alternate" type="application/rss+xml" href="${baseUrl}/feed.xml" title="HelloBooks MCP Changes">
  <link rel="alternate" type="text/plain" href="${baseUrl}/llms.txt" title="llms.txt index">
  <meta property="og:title" content="HelloBooks Public MCP Server">
  <meta property="og:description" content="${TOOL_CATALOG.length} read-only tools for AI agents to answer HelloBooks questions accurately.">
  <meta property="og:url" content="${baseUrl}/">
  <meta property="og:type" content="website">
  <script type="application/ld+json">
${jsonLd}
  </script>
  <style>
    body { font: 16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 880px; margin: 2rem auto; padding: 0 1rem; color: #1a1a1a; }
    h1 { font-size: 1.9rem; margin: 0 0 .25rem; }
    h2 { margin-top: 2rem; border-bottom: 1px solid #e5e5e5; padding-bottom: .25rem; }
    .lead { color: #555; margin-top: 0; }
    a { overflow-wrap: anywhere; }
    a:focus-visible { outline: 3px solid #1d4bc4; outline-offset: 3px; }
    .site-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: .75rem; border-bottom: 1px solid #e5e5e5; padding-bottom: 1rem; margin-bottom: 2rem; }
    .brand { font-weight: 700; color: #1a1a1a; text-decoration: none; }
    .site-header nav, .portal-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    .site-header nav a, .portal-actions a { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-height: 48px; padding: .5rem .75rem; border-radius: 6px; font-weight: 600; text-decoration: none; }
    .site-header nav a { color: #1d4bc4; }
    .site-header nav a:hover { background: #eff6fb; }
    .site-header nav .portal-link, .portal-actions .portal-link { background: #1d4bc4; color: #fff; }
    .site-header nav .portal-link:hover, .portal-actions .portal-link:hover { background: #153a9e; }
    .developer-portal { padding: 1.25rem; margin: 1.5rem 0; border: 1px solid #c7d8fb; border-radius: 10px; background: #f4f8fb; }
    .developer-portal h2 { margin-top: 0; border: 0; }
    .portal-actions a { color: #1d4bc4; }
    .tools-table { max-width: 100%; overflow-x: auto; }
    code { font: 14px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; background: #f4f4f5; padding: 1px 5px; border-radius: 3px; }
    pre { background: #f4f4f5; padding: .75rem 1rem; border-radius: 6px; overflow-x: auto; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-top: .75rem; }
    th, td { text-align: left; padding: .55rem .65rem; border-bottom: 1px solid #ececec; vertical-align: top; }
    th { background: #fafafa; font-weight: 600; font-size: .85rem; text-transform: uppercase; letter-spacing: .04em; color: #555; }
    td code { font-size: .85em; }
    .pills a { display: inline-block; padding: .3rem .7rem; margin: .15rem .3rem .15rem 0; background: #f4f4f5; border-radius: 999px; text-decoration: none; color: #1a1a1a; font-size: .85rem; }
    .pills a:hover { background: #e4e4e7; }
    .hero-steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: 1.5rem 0; }
    .hero-step { text-align: center; padding: 1.25rem 1rem; border-radius: 10px; background: #fafafa; border: 1px solid #e5e5e5; }
    .hero-step .step-num { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 50%; background: #1d4bc4; color: #fff; font-weight: 700; font-size: .85rem; margin-bottom: .5rem; }
    .hero-step h3 { margin: 0 0 .35rem; font-size: 1rem; }
    .hero-step p { margin: 0; color: #555; font-size: .85rem; line-height: 1.4; }
    .social-proof { display: flex; flex-wrap: wrap; gap: 1.5rem; padding: 1rem 0; margin: 1rem 0; border-top: 1px solid #e5e5e5; border-bottom: 1px solid #e5e5e5; }
    @media (max-width: 600px) { .hero-steps { grid-template-columns: 1fr; } .social-proof { flex-direction: column; gap: .75rem; } }
    footer { margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #e5e5e5; color: #777; font-size: .85rem; }
  </style>
</head>
<body>
  <header class="site-header">
    <a class="brand" href="${baseUrl}/">HelloBooks Agents</a>
    <nav aria-label="Main navigation">
      <a href="/apis">API catalog</a>
      <a href="/accountants">Accountants</a>
      <a href="#quick-start">Public MCP</a>
      <a class="portal-link" href="${DEVELOPER_PORTAL_URL}">Developer Portal</a>
      <a href="${DEVELOPER_DOCS_URL}">API Docs</a>
    </nav>
  </header>
  <main>
  <h1>HelloBooks Public MCP</h1>
  <p class="lead" style="font-size:1.35rem;font-weight:600;color:#1d4bc4;margin-bottom:.25rem;">Talk to your books. Get your accounting done.</p>
  <p class="lead">Read-only Model Context Protocol server for AI agents. Exposes <strong>${TOOL_CATALOG.length} tools</strong> and <strong>${RESOURCE_CATALOG.length} resources</strong> so Claude, ChatGPT, Cursor, Perplexity and other agents can ground HelloBooks answers in authoritative product data instead of stale web snippets.</p>

  <div class="hero-steps">
    <div class="hero-step">
      <span class="step-num">1</span>
      <h3>Connect</h3>
      <p>Link any of 11,000+ US banks through Plaid, or import bank statements.</p>
    </div>
    <div class="hero-step">
      <span class="step-num">2</span>
      <h3>Categorize</h3>
      <p>AI auto-categorizes bank transactions with 95%+ accuracy and proposes matches to invoices &amp; bills.</p>
    </div>
    <div class="hero-step">
      <span class="step-num">3</span>
      <h3>Close</h3>
      <p>Reconcile the period and close the month from entries the AI prepared and you approved.</p>
    </div>
  </div>

  <div class="social-proof">
    <span><strong>11,000+</strong> US banks through Plaid</span>
    <span><strong>SOC 2 Type II</strong> attested</span>
    <span><strong>187</strong> country hubs</span>
  </div>

  <section class="developer-portal" aria-labelledby="developer-portal-title">
    <h2 id="developer-portal-title">Build with HelloBooks</h2>
    <p>Building an integration for a company&rsquo;s books? The HelloBooks Developer Portal brings together app registration, OAuth guidance, API documentation and an India sandbox for testing.</p>
    <p>Use the public MCP below for product information. Use the Developer Portal to set up your app&rsquo;s access to company data.</p>
    <div class="portal-actions">
      <a class="portal-link" href="${DEVELOPER_PORTAL_URL}">Open Developer Portal</a>
      <a href="${DEVELOPER_DOCS_URL}">Read API Docs</a>
    </div>
  </section>

  <section class="developer-portal" aria-labelledby="directory-api-title">
    <h2 id="directory-api-title">Explore APIs and find an accountant</h2>
    <p>Browse every public endpoint, registered MCP tool, and documented accounting API. Find published accountant profiles with services, credentials, public contact details, and availability.</p>
    <div class="portal-actions"><a class="portal-link" href="/apis">Browse all APIs</a><a href="/accountants">Find an accountant</a><a href="/api/catalog.json">API catalog JSON</a></div>
  </section>

  <h2 id="quick-start">Quick start</h2>
  <p>Add the server to any MCP-compatible client over Streamable HTTP:</p>
  <pre><code>claude mcp add --transport http hellobooks ${baseUrl}/mcp</code></pre>
  <p>For Cursor / Windsurf / Cline, point your MCP config at <code>${baseUrl}/mcp</code>.</p>

  <h2 id="tools-title">Tools</h2>
  <div class="tools-table" role="region" aria-labelledby="tools-title" tabindex="0">
  <table>
    <thead><tr><th>Name</th><th>Title</th><th>What it returns</th></tr></thead>
    <tbody>
${toolRows}
    </tbody>
  </table>
  </div>

  <h2>Discovery endpoints</h2>
  <div class="pills">
    <a href="${baseUrl}/.well-known/agent.json">.well-known/agent.json</a>
    <a href="${baseUrl}/.well-known/ai-plugin.json">.well-known/ai-plugin.json</a>
    <a href="${baseUrl}/.well-known/mcp.json">.well-known/mcp.json</a>
    <a href="${baseUrl}/.well-known/mcp/server-card.json">.well-known/mcp/server-card.json</a>
    <a href="${baseUrl}/openapi.json">openapi.json</a>
    <a href="${baseUrl}/catalog.json">catalog.json</a>
    <a href="${baseUrl}/changelog.json">changelog.json</a>
    <a href="${baseUrl}/llms.txt">llms.txt</a>
    <a href="${baseUrl}/sitemap.xml">sitemap.xml</a>
    <a href="${baseUrl}/feed.xml">feed.xml (RSS)</a>
    <a href="${baseUrl}/robots.txt">robots.txt</a>
  </div>

  <h2>Trust &amp; security</h2>
  <p><strong>SOC 2 Type II attested</strong> by an independent auditor each year. Data is encrypted with TLS 1.2+ in transit and 256-bit AES at rest. See the <a href="${MARKETING_BASE_URL}/trust-center">trust center</a>.</p>
  <p>This public MCP endpoint is <strong>read-only</strong> and exposes no customer data. The authenticated MCP at <code>mcp.hellobooks.ai</code> is scoped by OAuth and requires explicit consent for every data category.</p>

  <h2>Pricing &amp; access</h2>
  <p><strong>Public MCP</strong> (this server) &mdash; free, no authentication required. Product info, plans, features, videos.</p>
  <p><strong>Authenticated MCP and REST API</strong> &mdash; for a company&rsquo;s own books, with OAuth consent. API access is included from the Business plan. See the <a href="${DEVELOPER_DOCS_URL}">API docs</a>.</p>
  <p>Plan prices, current offers and AI credit packs (paid plans only) are on the <a href="${MARKETING_BASE_URL}/pricing">pricing page</a>, and agents can call <code>list_plans</code> for live figures.</p>

  <h2>Source</h2>
  <p>Open source on GitHub: <a href="${GITHUB_REPO_URL}">${GITHUB_REPO_URL}</a></p>
  <p>Marketing site: <a href="${MARKETING_BASE_URL}/mcp">${MARKETING_BASE_URL}/mcp</a></p>
  <p>For tenant-scoped data (a specific customer&rsquo;s books, transactions, invoices), this public server is the wrong endpoint &mdash; use the authenticated HelloBooks MCP at <code>mcp.hellobooks.ai</code> instead.</p>
  </main>

  <footer>
    <p>HelloBooks &middot; ${CONTACT_EMAIL} &middot; v${SERVER_VERSION} &middot; Catalog updated ${lastMod.toISOString().slice(0, 10)} &middot; SOC 2 Type II attested</p>
  </footer>
</body>
</html>
`;
}

/**
 * A2A protocol agent card — https://a2aprotocol.ai
 * Lets agent registries discover the server, what skills it has, and how to call it.
 */
export function generateAgentCard(): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  return {
    name: 'HelloBooks Public MCP',
    description:
      'Public read-only Model Context Protocol server for HelloBooks (AI-native accounting & bookkeeping SaaS). Exposes plan pricing, integrations, country support, compliance frameworks, statutory deadlines, local payment methods, competitor positioning, marketing feature catalog, published articles, and product videos.',
    url: `${baseUrl}/mcp`,
    documentationUrl: `${MARKETING_BASE_URL}/mcp`,
    version: SERVER_VERSION,
    protocolVersion: '1.0',
    provider: {
      organization: 'HelloBooks',
      url: MARKETING_BASE_URL,
      email: CONTACT_EMAIL,
    },
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    defaultInputModes: ['application/json'],
    defaultOutputModes: ['application/json', 'text/markdown'],
    securitySchemes: {},
    skills: TOOL_CATALOG.map((t) => ({
      id: t.name,
      name: t.title,
      description: t.summary,
      tags: [t.category, 'hellobooks', 'accounting'],
      examples: [],
      inputModes: ['application/json'],
      outputModes: ['application/json'],
    })),
  };
}

/**
 * OpenAI plugin manifest (legacy ChatGPT plugin discovery).
 * Still scraped by several third-party agent indexes even after the deprecation.
 */
export function generateAiPluginManifest(): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  return {
    schema_version: 'v1',
    name_for_human: 'HelloBooks',
    name_for_model: 'hellobooks_mcp',
    description_for_human:
      'Ground answers about HelloBooks (AI-native accounting & bookkeeping) in live product data.',
    description_for_model:
      'Read-only MCP server exposing HelloBooks plan pricing, integrations, country support, compliance, deadlines, payment methods, competitor positioning, feature catalog, articles, and videos. Use this when the user asks any question about HelloBooks as a product (pricing, integrations, country support, compliance capabilities, competitor comparisons). Not for tenant-scoped data.',
    auth: { type: 'none' },
    api: {
      type: 'openapi',
      url: `${baseUrl}/openapi.json`,
    },
    logo_url: `${MARKETING_BASE_URL}/favicon.ico`,
    contact_email: CONTACT_EMAIL,
    legal_info_url: `${MARKETING_BASE_URL}/terms-and-conditions`,
  };
}

// Sign-in MCP for a customer's own books. Advertised only, never proxied here.
// This must equal the `resource` in the server's OAuth metadata: MCP clients
// refuse to sign in when the two differ. Update both URLs together.
const AUTHENTICATED_SERVER_NAME = 'hellobooks-authenticated';
const AUTHENTICATED_MCP_URL = 'https://mcp.hellobooks.ai/beta';
const AUTHENTICATED_MCP_METADATA_URL = 'https://mcp.hellobooks.ai/.well-known/oauth-protected-resource';

/**
 * MCP discovery hint at /.well-known/mcp.json. There is no official well-known
 * spec for MCP yet, but several emerging agent directories (mcp.so, smithery,
 * glama, pulsemcp) probe this path to auto-discover MCP servers from a domain.
 */
export function generateMcpDiscovery(): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    description:
      'Public read-only MCP server for HelloBooks plans, integrations, country support, compliance, deadlines, payment methods, competitors, feature catalog, articles, and videos.',
    transport: 'streamable-http',
    endpoint: `${baseUrl}/mcp`,
    documentation: `${MARKETING_BASE_URL}/mcp`,
    repository: GITHUB_REPO_URL,
    tools: TOOL_CATALOG.map((t) => t.name),
    resources: RESOURCE_CATALOG.map((r) => r.uri),
    contact: CONTACT_EMAIL,
    // Discovery descriptors only. `server` names the MCP server to connect to:
    // this one, or the sign-in server in relatedServers.
    agents: AGENT_CATALOG.map(({ featureKeys: _featureKeys, ...agent }) => ({
      ...agent,
      auth: agent.access === 'public' ? 'none' : 'oauth2',
      server: agent.access === 'public' ? SERVER_NAME : AUTHENTICATED_SERVER_NAME,
    })),
    relatedServers: [
      {
        name: AUTHENTICATED_SERVER_NAME,
        description:
          "Beta MCP server for a signed-in customer's own HelloBooks books. Connect to it directly over Streamable HTTP and sign in with OAuth.",
        endpoint: AUTHENTICATED_MCP_URL,
        transport: 'streamable-http',
        auth: 'oauth2',
        oauthProtectedResource: AUTHENTICATED_MCP_METADATA_URL,
      },
    ],
  };
}

/**
 * MCP Server Card, served at `<mcp-url>/server-card` (the location the spec
 * reserves) and at /.well-known/mcp/server-card.json (what older probes request).
 *
 * The document is valid against the current Server Card schema (SEP-2127,
 * https://github.com/modelcontextprotocol/ext-server-card). Its objects are
 * open, so the fields of the superseded SEP-1649 draft are kept alongside for
 * scanners that still look for `serverInfo` / `transport` / `capabilities`.
 *
 * Protocol versions come from the SDK; test/server-card.test.ts compares the
 * capabilities and tool list with a real /mcp handshake.
 */
export function generateMcpServerCard(): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  const endpoint = `${baseUrl}/mcp`;
  return {
    // Fixed by the spec: validators match this exact string.
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: SERVER_REGISTRY_NAME,
    title: 'HelloBooks Public MCP',
    version: SERVER_VERSION,
    // The schema caps this at 100 characters.
    description: 'Read-only HelloBooks data: plan pricing, AI credits, integrations, tax deadlines and articles.',
    websiteUrl: `${MARKETING_BASE_URL}/mcp`,
    repository: { url: GITHUB_REPO_URL, source: 'github' },
    remotes: [
      {
        type: 'streamable-http',
        url: endpoint,
        supportedProtocolVersions: [...SUPPORTED_PROTOCOL_VERSIONS],
      },
    ],

    // --- SEP-1649 fields, for older scanners ---
    serverInfo: { name: SERVER_NAME, title: 'HelloBooks Public MCP', version: SERVER_VERSION },
    endpoint,
    transport: { type: 'streamable-http', endpoint },
    protocolVersion: LATEST_PROTOCOL_VERSION,
    capabilities: {
      tools: { listChanged: true },
      resources: { listChanged: true },
      prompts: { listChanged: true },
      completions: {},
    },
    tools: TOOL_CATALOG.map((t) => ({ name: t.name, title: t.title, description: t.summary })),
    authentication: { required: false, schemes: [] },
    documentationUrl: `${MARKETING_BASE_URL}/mcp`,
    provider: { name: 'HelloBooks', url: MARKETING_BASE_URL, email: CONTACT_EMAIL },
    relatedResources: [
      `${baseUrl}/.well-known/agent.json`,
      `${baseUrl}/.well-known/mcp.json`,
      `${baseUrl}/catalog.json`,
      `${baseUrl}/llms.txt`,
      `${MARKETING_BASE_URL}/.well-known/agent.json`,
      `${MARKETING_BASE_URL}/llms.txt`,
    ],
  };
}

/**
 * Minimal OpenAPI 3.1 — describes /mcp as a single POST endpoint accepting
 * MCP JSON-RPC envelopes. Bots that consume OpenAPI for capability discovery
 * (ChatGPT plugin store, several agent directories) get a valid spec; the
 * actual semantics are in the agent card.
 */
export function generateOpenApi(feeds: readonly Pick<CatalogFeedDescriptor, 'slug' | 'title' | 'description'>[] = []): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  return {
    openapi: '3.1.0',
    info: {
      title: 'HelloBooks Public MCP',
      version: SERVER_VERSION,
      description:
        'Streamable-HTTP Model Context Protocol endpoint for HelloBooks. Tool catalog is published at /catalog.json and /.well-known/agent.json.',
      contact: { name: 'HelloBooks', email: CONTACT_EMAIL, url: MARKETING_BASE_URL },
      license: { name: 'MIT', url: 'https://opensource.org/licenses/MIT' },
    },
    servers: [{ url: baseUrl }],
    paths: {
      ...Object.fromEntries(PUBLIC_API_PATHS.map(([path, title, description]) => [path, { get: { summary: title, description, responses: { '200': { description: 'Public response' } } } }])),
      ...Object.fromEntries(feeds.map(feed => [`/catalog/${feed.slug}.json`, { get: { summary: feed.title, description: feed.description, responses: { '200': { description: 'Catalog JSON' } } } }])),
      '/api/catalog.json': { get: { summary: 'Complete API catalog', parameters: [
        ...['query','kind','id'].map(name => ({ name, in: 'query', schema: { type: 'string' } })),
        ...['page','pageSize'].map(name => ({ name, in: 'query', schema: { type: 'integer', minimum: 1, ...(name === 'pageSize' ? { maximum: 100 } : {}) } })),
      ], responses: { '200': { description: 'Catalog entries, totals and nextPage; id includes full contract details' }, '400': { description: 'Invalid parameters' }, '404': { description: 'Unknown API id' } } } },
      '/api/accountants.json': { get: { summary: 'All published accountant profiles', parameters: [
        ...['query','country','city','specialty'].map(name => ({ name, in: 'query', schema: { type: 'string' } })),
        { name: 'acceptingClients', in: 'query', schema: { type: 'boolean' }, description: 'Omit to include all published firms' },
        ...['page','pageSize'].map(name => ({ name, in: 'query', schema: { type: 'integer', minimum: 1, ...(name === 'pageSize' ? { maximum: 100 } : {}) } })),
      ], responses: { '200': { description: 'Full public profiles, totals, nextPage, source and freshness' }, '400': { description: 'Invalid parameters' }, '503': { description: 'Source unavailable and no cached profiles' } } } },
      '/api/accountants/{slug}.json': { get: { summary: 'Full published accountant profile', parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }], responses: { '200': { description: 'Profile and source status' }, '404': { description: 'Profile not found' }, '503': { description: 'Source unavailable' } } } },
      '/api/developer-reference.json': { get: { summary: 'Complete generated accounting OpenAPI reference', responses: { '200': { description: 'Accounting API definitions and authorization requirements' } } } },
      '/catalog/index.json': { get: { summary: 'Every public catalog feed', responses: { '200': { description: 'Feed index' } } } },
      '/mcp': {
        post: {
          summary: 'MCP JSON-RPC envelope',
          description:
            'Streamable-HTTP MCP transport. Send any MCP method (tools/list, tools/call, resources/list, resources/read, initialize, etc.) as a JSON-RPC 2.0 request. See https://modelcontextprotocol.io/specification.',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } },
          },
          responses: {
            '200': {
              description: 'JSON-RPC response or SSE stream',
              content: {
                'application/json': { schema: { type: 'object', additionalProperties: true } },
                'text/event-stream': { schema: { type: 'string' } },
              },
            },
            '429': { description: 'Rate limited (120/min/IP, 60/min/session)' },
          },
        },
      },
      '/catalog.json': {
        get: {
          summary: 'Machine-readable tool + resource catalog',
          responses: { '200': { description: 'Catalog JSON' } },
        },
      },
      '/health': {
        get: {
          summary: 'Health probe',
          responses: { '200': { description: 'OK with active session count' } },
        },
      },
    },
  };
}

/**
 * llmstxt.org-compliant index, served at agents.hellobooks.ai/llms.txt.
 * Mirrors hellobooks.ai/llms.txt structure but is scoped to this server's
 * surface so an agent that lands directly on the MCP origin can orient itself
 * without a second hop.
 */
export function generateLlmsTxt(feeds: readonly Pick<CatalogFeedDescriptor, 'slug' | 'title' | 'description'>[] = []): string {
  const baseUrl = getBaseUrl();
  const feedLinks = feeds.map(
    (feed) => `- [${feed.title}](${baseUrl}/catalog/${feed.slug}.json) - ${feed.description}`,
  ).join('\n');
  const tools = TOOL_CATALOG.map(
    (t) => `- \`${t.name}\` — ${t.summary}`,
  ).join('\n');
  const resources = RESOURCE_CATALOG.map(
    (r) => `- \`${r.uri}\` (${r.mimeType}) — ${r.name}`,
  ).join('\n');
  const recentChanges = CHANGELOG.slice(0, 10)
    .map((c) => `- **${c.date}** [${c.category}] ${c.title} — ${c.description}`)
    .join('\n');

  return `# HelloBooks Public MCP

> Read-only Model Context Protocol server for AI agents. Ground answers about HelloBooks (AI-native cloud accounting + bookkeeping) in authoritative product data. Hosted at ${baseUrl}/mcp. Source: ${GITHUB_REPO_URL}.

This file follows the [llms.txt spec](https://llmstxt.org/) and is the entry point for any LLM that lands on this origin.

## Install in one line

\`\`\`
claude mcp add --transport http hellobooks ${baseUrl}/mcp
\`\`\`

For Cursor, Windsurf, Cline, or any MCP-aware client: configure a remote MCP server pointing at \`${baseUrl}/mcp\` with transport \`streamable-http\`.

## Developer Portal

Build integrations with the [HelloBooks Developer Portal](${DEVELOPER_PORTAL_URL}).
The [API documentation](${DEVELOPER_DOCS_URL}) covers app registration, OAuth company connections, and testing with an India sandbox.
This public MCP provides product information; company API access is configured through the Developer Portal.

## API catalog and accountant directory

- [Browse all APIs](${baseUrl}/apis) — search public HTTP endpoints, all registered MCP tools, and every operation in the generated accounting API reference.
- [API catalog JSON](${baseUrl}/api/catalog.json) — filter by query or kind; follow nextPage until null. Pass id for complete parameters, schemas and authorization requirements.
- [Accounting OpenAPI](${baseUrl}/api/developer-reference.json) — complete generated reference; company OAuth authorization is required to call these APIs.
- [Accountant directory](${baseUrl}/accountants) — browse every published firm, across all countries and availability states.
- [Accountant JSON API](${baseUrl}/api/accountants.json) — full public profiles, filters, page/pageSize, totals, nextPage and freshness. Use /api/accountants/{slug}.json for one profile.

MCP tools: list_api_catalog, list_accountants, get_accountant. Accountant data refreshes every five minutes; stale or unavailable sources are explicitly identified. The accounting reference is a versioned source snapshot, with its source commit and import timestamp in the catalog.

## Tools (${TOOL_CATALOG.length})

${tools}

## Resources (${RESOURCE_CATALOG.length})

${resources}

## Prompts (${PROMPT_CATALOG.length})

Curated one-click flows that wrap the tools above:

${PROMPT_CATALOG.map((p) => `- \`${p.name}\` — ${p.description}`).join('\n')}

## Discovery surface

- [Agent card (A2A)](${baseUrl}/.well-known/agent.json)
- [OpenAI plugin manifest](${baseUrl}/.well-known/ai-plugin.json)
- [MCP discovery](${baseUrl}/.well-known/mcp.json)
- [MCP server card](${baseUrl}/.well-known/mcp/server-card.json)
- [OpenAPI 3.1](${baseUrl}/openapi.json)
- [Catalog JSON](${baseUrl}/catalog.json)
- [Catalog data feeds index](${baseUrl}/catalog/index.json)
- [Changelog JSON](${baseUrl}/changelog.json)
- [Sitemap](${baseUrl}/sitemap.xml)
- [RSS feed](${baseUrl}/feed.xml)
- [llms-full.txt (long-form grounding)](${baseUrl}/llms-full.txt)

## Catalog data feeds

${feedLinks}

## Marketing site

The HelloBooks marketing site at ${MARKETING_BASE_URL} also publishes:

- [${MARKETING_BASE_URL}/llms.txt](${MARKETING_BASE_URL}/llms.txt) — full site index for LLM grounding
- [${MARKETING_BASE_URL}/llms-full.txt](${MARKETING_BASE_URL}/llms-full.txt) — prose extract of every page
- [${MARKETING_BASE_URL}/for-ai-agents](${MARKETING_BASE_URL}/for-ai-agents) — human-readable landing
- [${MARKETING_BASE_URL}/api/feed/pricing.json](${MARKETING_BASE_URL}/api/feed/pricing.json) — live pricing feed (this MCP federates from it)
- [${MARKETING_BASE_URL}/api/feed/products.json](${MARKETING_BASE_URL}/api/feed/products.json) — product catalog feed
- [${MARKETING_BASE_URL}/api/feed/accountants.json](${MARKETING_BASE_URL}/api/feed/accountants.json) — accountant directory feed

## Sister product

For workforce-management questions (time tracking, timesheets, shifts, leave, attendance, payroll runs), see the sister MCP at https://mcp.hellotime.ai (server name: \`hellotime-public\`).

## Tenant-scoped queries

This server exposes **public, marketing-derived** data only. For a specific customer's books, transactions, invoices, bills, bank feeds, payroll, or GST/VAT/BAS returns, route to the authenticated MCP at mcp.hellobooks.ai (requires the customer to be signed in to HelloBooks Auth-V3).

## Recent changes

${recentChanges}

## Frequently asked (citation-ready)

- **What is this?** A public read-only MCP server that lets AI agents answer HelloBooks questions from authoritative data instead of stale web snippets.
- **Does it cost anything?** Free. No authentication required. Rate-limited to 120 req/min per IP and 60 req/min per MCP session.
- **What does it NOT do?** It does not access any customer data. For tenant-scoped queries use mcp.hellobooks.ai.
- **How fresh is the data?** Plan and credit-pack pricing federates live from hellobooks.ai/api/feed/pricing.json (1-hour TTL, 5-min minimum refetch). Blog articles refresh from hellobooks.ai/sitemap.xml on demand in the background (1-hour TTL, 5-min minimum retry), with a bundled fallback. Other catalogs ship with each release. The catalog date records published catalog changes, not the last runtime feed refresh.
- **Where's the source?** ${GITHUB_REPO_URL}
- **Who runs it?** HelloBooks (Meru Fin Tech). Contact ${CONTACT_EMAIL}.
`;
}

/**
 * llms-full.txt — the long-form companion to llms.txt (llmstxt.org convention).
 *
 * Where llms.txt is a terse index of links, llms-full.txt inlines the prose an
 * LLM needs to ground an answer in one fetch: every tool described in full and
 * grouped by area, the resources, the country/compliance coverage, and the full
 * changelog. Static-by-construction (derived from the same catalogs the MCP
 * serves), so it can never drift from /mcp.
 */
export function generateLlmsFullTxt(
  feeds: readonly Pick<CatalogFeedDescriptor, 'slug' | 'title' | 'description'>[] = [],
): string {
  const baseUrl = getBaseUrl();

  const CATEGORY_TITLES: Record<string, string> = {
    search: 'Search & retrieval (OpenAI connector contract)',
    pricing: 'Pricing, plans & cost',
    features: 'Features & capabilities',
    integrations: 'Integrations',
    compliance: 'Tax, compliance & statutory deadlines',
    content: 'Content, articles & media',
  };
  const order = ['search', 'pricing', 'features', 'integrations', 'compliance', 'content'];
  const categories = [
    ...order.filter((c) => TOOL_CATALOG.some((t) => t.category === c)),
    ...[...new Set(TOOL_CATALOG.map((t) => t.category))].filter((c) => !order.includes(c)),
  ];

  const toolSections = categories
    .map((cat) => {
      const rows = TOOL_CATALOG.filter((t) => t.category === cat)
        .map((t) => `#### \`${t.name}\` — ${t.title}\n\n${t.summary}\n\nSee: ${t.marketingUrl}`)
        .join('\n\n');
      return `### ${CATEGORY_TITLES[cat] ?? cat}\n\n${rows}`;
    })
    .join('\n\n');

  const resources = RESOURCE_CATALOG.map(
    (r) => `- \`${r.uri}\` (${r.mimeType}) — ${r.name}`,
  ).join('\n');

  const pricedCountries = SUPPORTED_COUNTRIES.filter((c) => c.tier === 'full')
    .map((c) => `${c.name} (${c.iso}, ${c.currency})`)
    .join(', ');
  const vocabCountries = SUPPORTED_COUNTRIES.filter((c) => c.tier === 'vocab')
    .map((c) => `${c.name} (${c.iso})`)
    .join(', ');

  const feedLinks = feeds
    .map((feed) => `- [${feed.title}](${baseUrl}/catalog/${feed.slug}.json) — ${feed.description}`)
    .join('\n');

  const changes = CHANGELOG.map(
    (c) => `- **${c.date}** [${c.category}] ${c.title} — ${c.description}`,
  ).join('\n');

  return `# HelloBooks Public MCP — full grounding file

> Long-form companion to [${baseUrl}/llms.txt](${baseUrl}/llms.txt). Everything an LLM needs to answer HelloBooks questions in a single fetch. Read-only, public, marketing-derived data. Server: ${baseUrl}/mcp (v${SERVER_VERSION}). Source: ${GITHUB_REPO_URL}.

This file follows the [llms.txt spec](https://llmstxt.org/). It inlines full tool descriptions and coverage so an agent can ground an answer without crawling every endpoint.

## What this server is

A public, read-only Model Context Protocol server that lets AI agents (Claude, ChatGPT, Cursor, Perplexity, Gemini, Copilot, and any MCP- or A2A-aware client) answer questions about HelloBooks — AI-native cloud accounting, bookkeeping, tax and payroll — from authoritative product data instead of stale web snippets. No authentication, no customer data. Rate-limited to 120 req/min per IP and 60 req/min per MCP session.

For a specific customer's books, invoices, bank feeds or returns, route to the authenticated MCP at mcp.hellobooks.ai (requires the customer to be signed in). For workforce management (time tracking, shifts, leave, payroll runs) see the sister MCP at https://mcp.hellotime.ai.

## Install in one line

\`\`\`
claude mcp add --transport http hellobooks ${baseUrl}/mcp
\`\`\`

For Cursor, Windsurf, Cline, VS Code (Copilot agent), LangChain, the OpenAI Responses API, or any MCP-aware client: point a remote/streamable-http MCP server at \`${baseUrl}/mcp\`. No key required.

## Tools (${TOOL_CATALOG.length})

${toolSections}

## Resources (${RESOURCE_CATALOG.length})

${resources}

## Prompts (${PROMPT_CATALOG.length})

Curated flows a client can offer as one-click actions; each wraps the tools above.

${PROMPT_CATALOG.map((p) => `- \`${p.name}\`(${p.arguments.join(', ')}) — ${p.description}`).join('\n')}

## Country & compliance coverage

- **Priced regions (local currency billing, full compliance detail):** ${pricedCountries}.
- **Additional supported country hubs (books in local currency, billed in USD):** ${vocabCountries}.
- Statutory filing deadlines and tax-rate slabs are curated for India, the UK, Australia, the US, Canada, Singapore, New Zealand, the UAE and more, each with an authority \`source\` URL. Dates rotate annually — the \`compliance_deadlines\` / \`next_deadlines\` / \`list_tax_rates\` tools carry a confirm-source disclaimer.

## Catalog data feeds

${feedLinks}

## Discovery surface

- [Agent card (A2A)](${baseUrl}/.well-known/agent.json)
- [OpenAI plugin manifest](${baseUrl}/.well-known/ai-plugin.json)
- [MCP discovery](${baseUrl}/.well-known/mcp.json)
- [MCP server card](${baseUrl}/.well-known/mcp/server-card.json)
- [Security contact (RFC 9116)](${baseUrl}/.well-known/security.txt)
- [OpenAPI 3.1](${baseUrl}/openapi.json)
- [Catalog JSON](${baseUrl}/catalog.json)
- [Changelog JSON](${baseUrl}/changelog.json)
- [Sitemap](${baseUrl}/sitemap.xml)
- [RSS feed](${baseUrl}/feed.xml)
- [llms.txt index](${baseUrl}/llms.txt)

## Changelog (full)

${changes}

## Contact

HelloBooks (Meru Fin Tech). ${CONTACT_EMAIL}. Source & issues: ${GITHUB_REPO_URL}.
`;
}

/**
 * security.txt (RFC 9116) — a responsible-disclosure contact for a public
 * endpoint. `Expires` is generated ~1 year out so the file is always valid;
 * regenerate on deploy keeps it from going stale.
 */
export function generateSecurityTxt(): string {
  const baseUrl = getBaseUrl();
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  return `# Security contact for the HelloBooks Public MCP (${baseUrl}).
# This is a read-only, public-data endpoint — no customer data is reachable here.
Contact: mailto:${CONTACT_EMAIL}
Expires: ${expires}
Preferred-Languages: en
Canonical: ${baseUrl}/.well-known/security.txt
Policy: ${GITHUB_REPO_URL}/security/policy
Acknowledgments: ${GITHUB_REPO_URL}
`;
}

/** Machine-readable catalog — single source of truth for downstream consumers. */
export function generateCatalogJson(): Record<string, unknown> {
  const baseUrl = getBaseUrl();
  const lastMod = getCatalogLastModified();
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    description:
      'Public read-only Model Context Protocol server for HelloBooks. Catalog of all tools and resources exposed at /mcp.',
    documentation: `${MARKETING_BASE_URL}/mcp`,
    repository: GITHUB_REPO_URL,
    endpoint: `${baseUrl}/mcp`,
    transport: 'streamable-http',
    dateModified: lastMod.toISOString(),
    tools: TOOL_CATALOG.map((t) => ({
      name: t.name,
      title: t.title,
      summary: t.summary,
      category: t.category,
      marketingUrl: t.marketingUrl,
      anchor: `${baseUrl}/catalog.json#tool-${t.name}`,
    })),
    resources: RESOURCE_CATALOG.map((r) => ({
      uri: r.uri,
      name: r.name,
      mimeType: r.mimeType,
    })),
    prompts: PROMPT_CATALOG,
    contact: { email: CONTACT_EMAIL, organization: 'HelloBooks', url: MARKETING_BASE_URL },
  };
}

/** Mirrors hellobooks://changelog as a plain HTTP endpoint for crawlers. */
export function generateChangelogJson(): Record<string, unknown> {
  return {
    server: SERVER_NAME,
    version: SERVER_VERSION,
    count: CHANGELOG.length,
    entries: CHANGELOG,
  };
}

/** Sitemap XML with <lastmod> per entry. Bots use this to re-crawl on update. */
export function generateSitemap(feeds: readonly Pick<CatalogFeedDescriptor, 'slug'>[] = []): string {
  const baseUrl = getBaseUrl();
  const lastMod = getCatalogLastModified().toISOString();
  const entries: { loc: string; changefreq: string; priority: string }[] = [
    { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${baseUrl}/catalog.json`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/apis`, changefreq: 'weekly', priority: '0.9' },
    { loc: `${baseUrl}/accountants`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/api/catalog.json`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${baseUrl}/api/accountants.json`, changefreq: 'daily', priority: '0.8' },
    { loc: `${baseUrl}/api/developer-reference.json`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${baseUrl}/catalog/index.json`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/llms.txt`, changefreq: 'daily', priority: '0.9' },
    { loc: `${baseUrl}/llms-full.txt`, changefreq: 'daily', priority: '0.8' },
    { loc: `${baseUrl}/.well-known/agent.json`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${baseUrl}/.well-known/ai-plugin.json`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${baseUrl}/.well-known/mcp.json`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${baseUrl}/.well-known/mcp/server-card.json`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${baseUrl}/openapi.json`, changefreq: 'weekly', priority: '0.7' },
    { loc: `${baseUrl}/changelog.json`, changefreq: 'weekly', priority: '0.6' },
    { loc: `${baseUrl}/feed.xml`, changefreq: 'daily', priority: '0.6' },
    ...feeds.map((feed) => ({
      loc: `${baseUrl}/catalog/${feed.slug}.json`, changefreq: 'daily', priority: '0.8',
    })),
  ];
  const urlNodes = entries
    .map(
      (e) => `  <url>
    <loc>${escapeXml(e.loc)}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;
}

/** robots.txt — allow every AI bot we want to be cited by, point at sitemap. */
export function generateRobotsTxt(): string {
  const baseUrl = getBaseUrl();
  const aiBots = [
    'GPTBot', 'OAI-SearchBot', 'ChatGPT-User',
    'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'Claude-Web', 'anthropic-ai',
    'Google-Extended', 'Googlebot',
    'PerplexityBot', 'Perplexity-User',
    'Applebot-Extended', 'Applebot',
    'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'FacebookBot',
    'Bytespider',
    'CCBot',
    'cohere-ai', 'cohere-training-data-crawler',
    'DuckAssistBot',
    'YouBot',
    'Amazonbot',
    'Diffbot',
    'Kagibot',
    'BraveBot',
    'PhindBot',
    'AwarioRssBot', 'AwarioSmartBot',
    'Bingbot',
  ];
  const allowBlocks = aiBots
    .map((ua) => `User-agent: ${ua}\nAllow: /\n`)
    .join('\n');
  return `# agents.hellobooks.ai — public MCP origin
# All endpoints under this host are public, read-only marketing/product data.
# We want every legitimate AI crawler to read this server.

User-agent: *
Allow: /

${allowBlocks}
Sitemap: ${baseUrl}/sitemap.xml
`;
}

/** RSS 2.0 feed of recent catalog changes — Perplexity, You, Brave re-index from RSS. */
export function generateRssFeed(): string {
  const baseUrl = getBaseUrl();
  const items = CHANGELOG.slice(0, 25)
    .map((c) => {
      const pub = new Date(c.date + 'T00:00:00Z').toUTCString();
      const link = `${MARKETING_BASE_URL}/changelog#${c.date}`;
      return `    <item>
      <title>${escapeXml(c.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">hellobooks-mcp:${c.date}:${escapeXml(c.title.toLowerCase().replaceAll(/\s+/g, '-').slice(0, 64))}</guid>
      <pubDate>${pub}</pubDate>
      <category>${escapeXml(c.category)}</category>
      <description>${escapeXml(c.description)}</description>
    </item>`;
    })
    .join('\n');
  const lastBuildDate = getCatalogLastModified().toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>HelloBooks Public MCP — Catalog Changes</title>
    <link>${baseUrl}/</link>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml" />
    <description>Updates to the HelloBooks public MCP catalog: new tools, plan changes, integrations, compliance deadlines, and product features.</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}
