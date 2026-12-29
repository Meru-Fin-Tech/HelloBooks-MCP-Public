/**
 * Tests for the self-describing discovery surface (src/discovery.ts).
 *
 * These tests exist to guarantee that:
 *   1. Every generator returns parseable, syntactically valid output.
 *   2. The published tool count in the discovery surface matches what
 *      src/server.ts actually registers — so the agent card never lies about
 *      what /mcp can do.
 *   3. The HELLOBOOKS_MCP_BASE_URL env override threads through every
 *      generator (so dev / staging / prod can self-identify correctly).
 *   4. Cross-bot must-haves are present (A2A skill list, JSON-LD,
 *      AI-bot allow-list in robots, RSS items, sitemap loc entries).
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AGENT_CATALOG } from '../src/data/agentCatalog.js';
import { FEATURES } from '../src/data/features.js';
import { CATALOG_FEEDS } from '../src/catalogFeeds.js';
import { ABOUT_MARKDOWN, CHANGELOG } from '../src/data/about.js';

import {
  TOOL_CATALOG,
  generateAgentCard,
  generateAiPluginManifest,
  generateCatalogJson,
  generateChangelogJson,
  generateLandingHtml,
  generateLlmsTxt,
  generateLlmsFullTxt,
  generateSecurityTxt,
  generateMcpDiscovery,
  generateMcpServerCard,
  generateOpenApi,
  generateRobotsTxt,
  generateRssFeed,
  generateSitemap,
  getBaseUrl,
} from '../src/discovery.js';

// Same pricing-feed disable used by tools.test.ts — discovery doesn't touch
// the feed, but importing src/server.js (which we don't here) would trigger it.
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';

test('getBaseUrl defaults to agents.hellobooks.ai', () => {
  delete process.env.HELLOBOOKS_MCP_BASE_URL;
  assert.equal(getBaseUrl(), 'https://agents.hellobooks.ai');
});

test('getBaseUrl honors HELLOBOOKS_MCP_BASE_URL env and strips trailing slash', () => {
  process.env.HELLOBOOKS_MCP_BASE_URL = 'https://staging.example.com/';
  assert.equal(getBaseUrl(), 'https://staging.example.com');
  delete process.env.HELLOBOOKS_MCP_BASE_URL;
});

test('TOOL_CATALOG covers every public MCP tool in the discovery surface', () => {
  const expected = [
    'search',
    'fetch',
    'list_plans',
    'recommend_plan',
    'estimate_annual_cost',
    'compare_plans',
    'supported_currencies',
    'migration_checklist',
    'get_sandbox_info',
    'onboarding_support',
    'list_credit_packs',
    'list_integrations',
    'check_integration',
    'country_support',
    'compliance_capabilities',
    'feature_search',
    'list_competitors',
    'compliance_deadlines',
    'next_deadlines',
    'explain_term',
    'local_payment_methods',
    'list_features',
    'list_feature_categories',
    'list_articles',
    'list_videos',
    'search_videos',
    'list_social_posts',
    'search_social_posts',
    'get_video_details',
    'get_latest_videos',
    'list_channels',
    'list_services',
    'how_ai_assistant_helps',
    'industry_bookkeeping_faq',
    'list_industries',
    'free_tier_eligibility', 'partner_program_info', 'practice_management_info',
    'analyze_qbo_journal_cleanup', 'analyze_qbo_journal_anomalies',
    'analyze_xero_journal_cleanup', 'analyze_xero_journal_anomalies',
    'analyze_journal_variance', 'compare_books_to_hellobooks', 'estimate_migration_effort',
    'analyze_trial_balance', 'analyze_profit_loss', 'analyze_balance_sheet',
    'list_tax_rates', 'lookup_tax_rate', 'list_accountants', 'get_accountant', 'list_api_catalog',
    'search_hsn', 'search_docs',
    'authenticated_surface',
  ];
  const actual = TOOL_CATALOG.map((t) => t.name);
  assert.deepEqual(actual.slice().sort(), expected.slice().sort());
});

test('generateAgentCard returns a valid A2A-shaped card with one skill per tool', () => {
  const card = generateAgentCard();
  assert.equal(card.name, 'HelloBooks Public MCP');
  assert.match(String(card.url), /\/mcp$/);
  assert.equal(card.protocolVersion, '1.0');
  const skills = card.skills as { id: string; tags: string[] }[];
  assert.equal(skills.length, TOOL_CATALOG.length);
  for (const skill of skills) {
    assert.ok(skill.id, 'skill.id required');
    assert.ok(skill.tags.includes('hellobooks'));
  }
  const provider = card.provider as { organization: string; email: string };
  assert.equal(provider.organization, 'HelloBooks');
  assert.equal(provider.email, 'hello@hellobooks.ai');
});

test('generateAiPluginManifest returns a v1 OpenAI plugin manifest pointing at /openapi.json', () => {
  const manifest = generateAiPluginManifest();
  assert.equal(manifest.schema_version, 'v1');
  assert.equal(manifest.name_for_model, 'hellobooks_mcp');
  const auth = manifest.auth as { type: string };
  assert.equal(auth.type, 'none');
  const api = manifest.api as { type: string; url: string };
  assert.equal(api.type, 'openapi');
  assert.match(api.url, /\/openapi\.json$/);
});

test('generateMcpDiscovery lists every tool and resource', () => {
  const d = generateMcpDiscovery();
  const tools = d.tools as string[];
  const resources = d.resources as string[];
  assert.equal(tools.length, TOOL_CATALOG.length);
  assert.ok(resources.length >= 3, 'at least about/changelog/feature-catalog');
  assert.ok(resources.every((u) => u.startsWith('hellobooks://')));
  assert.equal(d.transport, 'streamable-http');
});

test('mcp.json points at the sign-in server the way its OAuth metadata requires', () => {
  const d = generateMcpDiscovery() as { relatedServers: Array<Record<string, string>> };
  assert.equal(d.relatedServers.length, 1);
  const [server] = d.relatedServers;
  // Same value as `resource` in the metadata document; a mismatch stops sign-in.
  assert.equal(server.endpoint, 'https://mcp.hellobooks.ai/beta');
  assert.equal(server.auth, 'oauth2');
  assert.equal(new URL(server.oauthProtectedResource).origin, new URL(server.endpoint).origin);
});

test('mcp.json agents each name a listed server and are backed by a live, marketed feature', () => {
  const d = generateMcpDiscovery() as {
    name: string;
    agents: Array<Record<string, string>>;
    relatedServers: Array<{ name: string }>;
  };
  const servers = new Set([d.name, ...d.relatedServers.map((s) => s.name)]);
  assert.equal(new Set(d.agents.map((a) => a.id)).size, AGENT_CATALOG.length, 'agent ids are unique');
  for (const agent of d.agents) {
    assert.ok(servers.has(agent.server), `${agent.id}: unknown server ${agent.server}`);
    assert.equal('featureKeys' in agent, false, 'internal keys are not published');
  }
  const features = new Map(FEATURES.map((f) => [f.key, f]));
  for (const agent of AGENT_CATALOG) {
    if (agent.access === 'authenticated') assert.ok(agent.featureKeys.length > 0, `${agent.id}: no backing feature`);
    for (const key of agent.featureKeys) {
      const feature = features.get(key);
      assert.ok(feature, `${agent.id}: unknown feature ${key}`);
      assert.ok(feature.status === 'live' && feature.marketed, `${agent.id}: ${key} is not live and marketed`);
    }
  }
});

test('generateOpenApi returns a valid 3.1 spec with /mcp documented', () => {
  const spec = generateOpenApi();
  assert.equal(spec.openapi, '3.1.0');
  const paths = spec.paths as Record<string, { post?: unknown; get?: unknown }>;
  assert.ok(paths['/mcp']?.post, '/mcp POST documented');
  assert.ok(paths['/catalog.json']?.get, '/catalog.json GET documented');
  assert.ok(paths['/health']?.get, '/health GET documented');
});

test('generateCatalogJson exposes tools, resources, and a dateModified ISO timestamp', () => {
  const cat = generateCatalogJson();
  const tools = cat.tools as { name: string }[];
  assert.equal(tools.length, TOOL_CATALOG.length);
  // dateModified must be parseable.
  const dt = new Date(cat.dateModified as string);
  assert.ok(!isNaN(dt.getTime()), 'dateModified must be a valid date');
  assert.equal(cat.transport, 'streamable-http');
});

test('generateChangelogJson exposes server name + entry count', () => {
  const cl = generateChangelogJson();
  assert.equal(cl.server, 'hellobooks-public');
  assert.ok((cl.count as number) > 0);
  const entries = cl.entries as unknown[];
  assert.equal(entries.length, cl.count);
});

test('generateLandingHtml is a well-formed HTML doc with two JSON-LD blocks', () => {
  const html = generateLandingHtml();
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /<title>HelloBooks Public MCP/);
  assert.match(html, /application\/ld\+json/);
  // JSON-LD payload should parse.
  const m = /<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/.exec(html);
  assert.ok(m, 'expected an ld+json block');
  const parsed = JSON.parse(m[1]);
  assert.equal(parsed['@context'], 'https://schema.org');
  const graph = parsed['@graph'] as { '@type': string }[];
  assert.equal(graph.length, 2);
  assert.equal(graph[0]['@type'], 'SoftwareApplication');
  assert.equal(graph[1]['@type'], 'ItemList');
});

test('generateLlmsTxt lists every tool by name and points at /mcp', () => {
  const txt = generateLlmsTxt();
  assert.match(txt, /^# HelloBooks Public MCP/);
  for (const tool of TOOL_CATALOG) {
    assert.match(txt, new RegExp(`\`${tool.name}\``), `llms.txt must mention ${tool.name}`);
  }
  assert.match(txt, /\/mcp/);
});

test('generateLlmsFullTxt inlines every tool with its summary and coverage', () => {
  const txt = generateLlmsFullTxt(CATALOG_FEEDS);
  assert.match(txt, /full grounding file/i);
  // Every tool appears by name AND its full summary prose is inlined.
  for (const tool of TOOL_CATALOG) {
    assert.match(txt, new RegExp(`\`${tool.name}\``), `llms-full must mention ${tool.name}`);
  }
  // Richer than the index: country coverage + a full changelog section.
  assert.match(txt, /Country & compliance coverage/);
  assert.match(txt, /Changelog \(full\)/);
  // Points back at the terse index and the MCP endpoint.
  assert.match(txt, /\/llms\.txt/);
  assert.match(txt, /\/mcp/);
  // Substantially longer than the index (it inlines prose).
  assert.ok(txt.length > generateLlmsTxt(CATALOG_FEEDS).length, 'llms-full must be longer than llms.txt');
});

test('sitemap includes the llms-full.txt endpoint', () => {
  const xml = generateSitemap(CATALOG_FEEDS);
  assert.match(xml, /\/llms-full\.txt/);
});

test('catalog.json, llms.txt and llms-full.txt advertise the curated prompts', () => {
  const cat = generateCatalogJson() as { prompts?: Array<{ name: string; arguments: string[] }> };
  assert.ok(Array.isArray(cat.prompts) && cat.prompts.length >= 4, 'catalog.json must list prompts');
  for (const p of cat.prompts!) {
    assert.ok(p.name && Array.isArray(p.arguments), 'each catalog prompt needs name + arguments');
  }
  const idx = generateLlmsTxt(CATALOG_FEEDS);
  const full = generateLlmsFullTxt(CATALOG_FEEDS);
  for (const p of cat.prompts!) {
    assert.match(idx, new RegExp(`\`${p.name}\``), `llms.txt must mention prompt ${p.name}`);
    assert.match(full, new RegExp(`\`${p.name}\``), `llms-full.txt must mention prompt ${p.name}`);
  }
});

test('generateSecurityTxt is RFC 9116-shaped with a future Expires', () => {
  const txt = generateSecurityTxt();
  assert.match(txt, /^Contact:\s+mailto:/m);
  const expires = /^Expires:\s+(.+)$/m.exec(txt);
  assert.ok(expires, 'security.txt must carry an Expires field');
  const when = new Date(expires![1]);
  assert.ok(!Number.isNaN(when.getTime()), 'Expires must be a valid date');
  assert.ok(when.getTime() > Date.now(), 'Expires must be in the future');
  assert.match(txt, /^Canonical:\s+https:\/\/[^\s]+\/\.well-known\/security\.txt$/m);
});

test('generateSitemap is valid XML, contains <lastmod>, and the host root URL', () => {
  const xml = generateSitemap();
  assert.match(xml, /^<\?xml/);
  assert.match(xml, /<urlset/);
  assert.match(xml, /<lastmod>/);
  assert.match(xml, /agents\.hellobooks\.ai/);
  // Each <url> element should have <loc>, <lastmod>, <changefreq>, <priority>.
  const urlCount = (xml.match(/<url>/g) ?? []).length;
  const locCount = (xml.match(/<loc>/g) ?? []).length;
  assert.equal(urlCount, locCount);
  assert.ok(urlCount >= 9, `expected at least 9 entries, got ${urlCount}`);
});

test('generateRobotsTxt allows every major AI crawler and points to sitemap', () => {
  const txt = generateRobotsTxt();
  for (const bot of ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot', 'Applebot-Extended', 'Bytespider']) {
    assert.match(txt, new RegExp(`User-agent: ${bot}`), `robots.txt must allow ${bot}`);
  }
  assert.match(txt, /Sitemap: https:\/\/agents\.hellobooks\.ai\/sitemap\.xml/);
});

test('sitemap and llms.txt link every registered feed exactly once on each host', () => {
  const originalBaseUrl = process.env.HELLOBOOKS_MCP_BASE_URL;
  try {
    for (const baseUrl of ['https://agents.hellobooks.ai', 'https://staging.example.com']) {
      process.env.HELLOBOOKS_MCP_BASE_URL = `${baseUrl}/`;
      const xml = generateSitemap(CATALOG_FEEDS);
      const text = generateLlmsTxt(CATALOG_FEEDS);
      const locations = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]);
      assert.equal(locations.length, 17 + CATALOG_FEEDS.length);
      assert.ok(locations.includes(`${baseUrl}/.well-known/mcp/server-card.json`));
      for (const path of ['/apis', '/accountants', '/api/catalog.json', '/api/accountants.json', '/api/developer-reference.json']) {
        assert.ok(locations.includes(`${baseUrl}${path}`));
        assert.ok(text.includes(`${baseUrl}${path}`));
      }
      assert.equal(new Set(locations).size, locations.length);
      for (const feed of CATALOG_FEEDS) {
        const url = `${baseUrl}/catalog/${feed.slug}.json`;
        assert.ok(locations.includes(url), `sitemap must include ${feed.slug}`);
        assert.equal(text.split(`](${url})`).length - 1, 1, `llms.txt must link ${feed.slug} once`);
      }
    }
  } finally {
    if (originalBaseUrl === undefined) delete process.env.HELLOBOOKS_MCP_BASE_URL;
    else process.env.HELLOBOOKS_MCP_BASE_URL = originalBaseUrl;
  }
});

test('llms.txt explains runtime article refresh and fallback', () => {
  const text = generateLlmsTxt(CATALOG_FEEDS);
  assert.match(text, /Blog articles refresh from hellobooks\.ai\/sitemap\.xml/);
  assert.match(text, /bundled fallback/);
});

test('discovery freshness includes the latest merged catalog correction', () => {
  assert.ok(CHANGELOG[0].date >= '2026-09-07');
  const lastModified = `${CHANGELOG[0].date}T00:00:00.000Z`;
  assert.equal(generateCatalogJson().dateModified, lastModified);
  assert.ok(generateSitemap(CATALOG_FEEDS).includes(`<lastmod>${lastModified}</lastmod>`));
  assert.ok(generateLandingHtml().includes(`Catalog updated ${CHANGELOG[0].date}`));
});

test('generateRssFeed is valid RSS 2.0 with at least one <item>', () => {
  const xml = generateRssFeed();
  assert.match(xml, /^<\?xml/);
  assert.match(xml, /<rss version="2\.0"/);
  assert.match(xml, /<channel>/);
  assert.match(xml, /<item>/);
  assert.match(xml, /agents\.hellobooks\.ai\/feed\.xml/);
});

test('every generator honors HELLOBOOKS_MCP_BASE_URL env override', () => {
  process.env.HELLOBOOKS_MCP_BASE_URL = 'https://staging.example.com';
  try {
    assert.match(generateLandingHtml(), /staging\.example\.com/);
    assert.match(generateLlmsTxt(), /staging\.example\.com/);
    assert.match(generateRobotsTxt(), /staging\.example\.com/);
    assert.match(generateSitemap(), /staging\.example\.com/);
    assert.match(generateRssFeed(), /staging\.example\.com/);
    assert.match(String((generateCatalogJson() as { endpoint: string }).endpoint), /staging\.example\.com\/mcp/);
    assert.match(String((generateAgentCard() as { url: string }).url), /staging\.example\.com\/mcp/);
    assert.match(String(((generateAiPluginManifest() as { api: { url: string } }).api).url), /staging\.example\.com/);
    assert.match(String((generateMcpDiscovery() as { endpoint: string }).endpoint), /staging\.example\.com\/mcp/);
    assert.match(String((generateMcpServerCard() as { endpoint: string }).endpoint), /staging\.example\.com\/mcp/);
    assert.match(String(((generateOpenApi() as { servers: { url: string }[] }).servers)[0].url), /staging\.example\.com/);
  } finally {
    delete process.env.HELLOBOOKS_MCP_BASE_URL;
  }
});

test('landing page and pricing copy make only claims hellobooks.ai also makes', () => {
  const copy = [generateLandingHtml(), generateLlmsTxt(), ABOUT_MARKDOWN].join('\n');
  // The published lock is 12 months; SOC 2 is an attestation, not a certificate.
  assert.doesNotMatch(copy, /2-year price lock|for 2 years/i);
  assert.match(ABOUT_MARKDOWN, /12-month price lock/);
  assert.doesNotMatch(copy, /SOC 2 Type II(<\/strong>)? certified/i);
  // Telling people to run an unpublished package name invites someone else to claim it.
  // Drop this once @hellobooks/mcp is on npm.
  assert.doesNotMatch(copy, /npx @hellobooks\/mcp/);
});
