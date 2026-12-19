/**
 * Noindex MCP page templates — programmatic pages served on agents.hellobooks.ai
 * that are readable by AI agents and MCP crawlers but carry
 * `<meta name="robots" content="noindex">` and `X-Robots-Tag: noindex`
 * so Google does not index them.
 *
 * Purpose: give AI agents deep, structured reference pages for every
 * combination of feature × country, tax rate × jurisdiction, plan × region,
 * etc., without polluting Google's index with thousands of near-duplicate
 * thin pages. MCP crawlers (ClaudeBot, GPTBot, PerplexityBot, etc.) ignore
 * noindex and will still read and cite the content.
 *
 * Each template defines a URL pattern, the data sources that populate it,
 * the estimated page count, and a content description. The router in
 * src/server.ts (or a dedicated middleware) generates HTML on the fly from
 * the data modules.
 */

export interface NoindexPageTemplate {
  slug: string;
  urlPattern: string;
  dataSource: string;
  estimatedCount: number;
  description: string;
  priority: 'high' | 'medium' | 'low';
}

/** Top 30 countries by MCP query volume for combinatorial pages. */
export const TOP_COUNTRIES = [
  'US', 'IN', 'GB', 'CA', 'AU', 'AE', 'SG', 'NZ',
  'DE', 'FR', 'JP', 'BR', 'MX', 'ZA', 'NG', 'KE',
  'PH', 'ID', 'MY', 'TH', 'VN', 'PK', 'BD', 'LK',
  'SA', 'QA', 'KW', 'OM', 'BH', 'EG',
] as const;

export const NOINDEX_PAGE_TEMPLATES: readonly NoindexPageTemplate[] = [
  // ── Feature × Country  (165 features × 30 countries = 4,950) ──────────
  {
    slug: 'feature-country',
    urlPattern: '/mcp/features/:featureSlug/in/:countryCode',
    dataSource: 'src/data/features.ts × TOP_COUNTRIES',
    estimatedCount: 4950,
    description:
      'Per-feature page localized to a country: feature description, availability, ' +
      'relevant compliance notes, local pricing tier that includes it, and related ' +
      'integrations available in that market.',
    priority: 'high',
  },

  // ── Help articles as MCP reference pages  (top 500) ───────────────────
  {
    slug: 'help-article',
    urlPattern: '/mcp/help/:articleSlug',
    dataSource: 'src/data/articles.ts + articlesDiscovered.ts (top 500 by recency)',
    estimatedCount: 500,
    description:
      'Structured reference page per help article: title, excerpt, tags, country ' +
      'relevance, related features, and a canonical link back to hellobooks.ai/blog.',
    priority: 'high',
  },

  // ── Tax rate × Country  (36 rates × 30 countries = 1,080) ─────────────
  {
    slug: 'tax-country',
    urlPattern: '/mcp/tax/:taxRateSlug/in/:countryCode',
    dataSource: 'src/data/taxRates.ts × TOP_COUNTRIES',
    estimatedCount: 1080,
    description:
      'Tax rate detail page localized to a country: rate name, percentage, ' +
      'applicable transaction types, effective dates, compliance deadlines, ' +
      'and HelloBooks automation for that tax in that jurisdiction.',
    priority: 'high',
  },

  // ── Payment method × Country  (30 methods × 30 countries = 900) ───────
  {
    slug: 'payment-country',
    urlPattern: '/mcp/payments/:methodSlug/in/:countryCode',
    dataSource: 'src/data/paymentMethods.ts × TOP_COUNTRIES',
    estimatedCount: 900,
    description:
      'Payment method availability per country: method name, type (bank, card, ' +
      'wallet, UPI), processing times, fees if published, and which HelloBooks ' +
      'plan tiers support it.',
    priority: 'medium',
  },

  // ── Integration × Country  (24 integrations × 30 countries = 720) ─────
  {
    slug: 'integration-country',
    urlPattern: '/mcp/integrations/:integrationSlug/in/:countryCode',
    dataSource: 'src/data/integrations.ts × TOP_COUNTRIES',
    estimatedCount: 720,
    description:
      'Integration detail page per country: what the integration does, ' +
      'setup steps, country-specific configuration, pricing tier required, ' +
      'and related features.',
    priority: 'medium',
  },

  // ── Plan × Region × Billing cycle  (9 plans × 8 regions × 2 = 144) ───
  {
    slug: 'plan-region-billing',
    urlPattern: '/mcp/plans/:planSlug/:regionCode/:billingCycle',
    dataSource: 'src/data/plans.ts (PLANS × PRICED_REGIONS × monthly|annual)',
    estimatedCount: 144,
    description:
      'Detailed plan page per region and billing cadence: full feature list, ' +
      'local price in local currency, annual discount amount, included companies, ' +
      'extra company cost, available add-ons, and AI credit allowance.',
    priority: 'high',
  },

  // ── Compliance deadline × Jurisdiction  (27 × 10 = 270) ──────────────
  {
    slug: 'compliance-jurisdiction',
    urlPattern: '/mcp/compliance/:deadlineSlug/in/:jurisdictionCode',
    dataSource: 'src/data/complianceDeadlines.ts × top 10 jurisdictions',
    estimatedCount: 270,
    description:
      'Compliance deadline detail per jurisdiction: deadline name, due date, ' +
      'penalty for missing it, which HelloBooks features automate preparation, ' +
      'and step-by-step filing guidance.',
    priority: 'medium',
  },

  // ── Feature comparison pairs  (top 200 popular combos) ────────────────
  {
    slug: 'feature-compare',
    urlPattern: '/mcp/compare/:featureA-vs-:featureB',
    dataSource: 'src/data/features.ts (curated pairs)',
    estimatedCount: 200,
    description:
      'Side-by-side comparison of two HelloBooks features: what each does, ' +
      'which plans include them, pricing difference, use cases, and when to ' +
      'use one vs the other.',
    priority: 'low',
  },

  // ── Video transcript pages  (193) ─────────────────────────────────────
  {
    slug: 'video-transcript',
    urlPattern: '/mcp/videos/:videoSlug',
    dataSource: 'src/data/videos.ts',
    estimatedCount: 193,
    description:
      'Video reference page: title, duration, topic tags, transcript summary, ' +
      'related features, and a link to the video on hellobooks.ai.',
    priority: 'low',
  },

  // ── API resource detail pages  (109) ──────────────────────────────────
  {
    slug: 'api-resource',
    urlPattern: '/mcp/api/:resourceSlug',
    dataSource: 'src/data/authenticatedSurface.ts (API_RESOURCES)',
    estimatedCount: 109,
    description:
      'API resource reference: resource name, HTTP methods, required OAuth ' +
      'scopes, request/response schema summary, rate limits, and example ' +
      'use cases for AI agent integration.',
    priority: 'medium',
  },

  // ── Competitor comparison pages  (12 × 5 angles = 60) ─────────────────
  {
    slug: 'competitor-compare',
    urlPattern: '/mcp/vs/:competitorSlug/:angle',
    dataSource: 'src/data/competitors.ts × [pricing, features, integrations, compliance, ai]',
    estimatedCount: 60,
    description:
      'HelloBooks vs competitor comparison by angle: pricing comparison, ' +
      'feature-by-feature matrix, integration ecosystem, compliance coverage, ' +
      'or AI capabilities.',
    priority: 'medium',
  },

  // ── Glossary term pages  (31) ─────────────────────────────────────────
  {
    slug: 'glossary-term',
    urlPattern: '/mcp/glossary/:termSlug',
    dataSource: 'src/data/glossary.ts',
    estimatedCount: 31,
    description:
      'Accounting glossary term: definition, related terms, which HelloBooks ' +
      'features handle it, and example transactions.',
    priority: 'low',
  },

  // ── OAuth scope reference pages  (23) ─────────────────────────────────
  {
    slug: 'oauth-scope',
    urlPattern: '/mcp/scopes/:scopeSlug',
    dataSource: 'src/data/authenticatedSurface.ts (OAUTH_SCOPES)',
    estimatedCount: 23,
    description:
      'OAuth scope reference: scope name, what it grants access to, which ' +
      'API resources require it, and minimum plan tier.',
    priority: 'low',
  },

  // ── Capability pages  (25) ────────────────────────────────────────────
  {
    slug: 'capability',
    urlPattern: '/mcp/capabilities/:capabilitySlug',
    dataSource: 'src/data/capabilities.ts',
    estimatedCount: 25,
    description:
      'Platform capability detail: what the capability is, supported countries, ' +
      'required plan tier, setup steps, and related integrations.',
    priority: 'low',
  },

  // ── Country hub pages  (187) ──────────────────────────────────────────
  {
    slug: 'country-hub',
    urlPattern: '/mcp/countries/:countryCode',
    dataSource: 'src/data/supportedCountries.ts',
    estimatedCount: 187,
    description:
      'Country hub: local currency, tax regime, available payment methods, ' +
      'compliance deadlines, pricing in local or USD, bank integrations, ' +
      'and country-specific features.',
    priority: 'high',
  },
];

/**
 * Returns the total estimated page count across all templates.
 */
export function getTotalNoindexPageCount(): number {
  return NOINDEX_PAGE_TEMPLATES.reduce((sum, t) => sum + t.estimatedCount, 0);
}

/**
 * Generates the full list of noindex page URL slugs for sitemap/discovery.
 * In production this would iterate over the actual data arrays; here it
 * returns the template metadata for the router to expand at request time.
 */
export function getNoindexPageSummary(): {
  totalPages: number;
  byPriority: Record<string, number>;
  templates: Array<{ slug: string; urlPattern: string; count: number }>;
} {
  const byPriority: Record<string, number> = {};
  for (const t of NOINDEX_PAGE_TEMPLATES) {
    byPriority[t.priority] = (byPriority[t.priority] ?? 0) + t.estimatedCount;
  }
  return {
    totalPages: getTotalNoindexPageCount(),
    byPriority,
    templates: NOINDEX_PAGE_TEMPLATES.map((t) => ({
      slug: t.slug,
      urlPattern: t.urlPattern,
      count: t.estimatedCount,
    })),
  };
}
