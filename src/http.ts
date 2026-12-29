/**
 * HTTP transport entry point.
 *
 * Exposes the MCP server over Streamable HTTP at POST /mcp, SSE GET /mcp and
 * session termination DELETE /mcp, with two layers of rate limiting:
 *   1. Per-IP global limiter (catches scrapers / runaway clients).
 *   2. Per-session limiter (caps single-session requests to a reasonable bound).
 *
 * Health-check at /health, transport-agnostic JSON probe at /info.
 *
 * Discovery surface (see ./discovery.ts) at:
 *   /                            HTML landing + JSON-LD
 *   /.well-known/agent.json      A2A protocol agent card
 *   /.well-known/ai-plugin.json  OpenAI plugin manifest
 *   /.well-known/mcp.json        MCP discovery hint
 *   /mcp/server-card             MCP Server Card (also /.well-known/mcp/server-card.json)
 *   /openapi.json                OpenAPI 3.1
 *   /llms.txt                    llmstxt.org index
 *   /catalog.json                Machine-readable tool/resource catalog
 *   /changelog.json              Recent catalog changes
 *   /sitemap.xml                 Sitemap with <lastmod>
 *   /robots.txt                  AI-bot allow-list
 *   /feed.xml                    RSS 2.0 of catalog changes
 *
 * No authentication — by design. The catalog is public-only data.
 */

import express, { type Request, type Response } from 'express';
import compression from 'compression';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { createServer, SERVER_VERSION } from './server.js';
import { track } from './analytics.js';
import { mcpAnalytics } from './middleware/mcpAnalytics.js';
import { createVoiceKnowledgeRouter } from './voiceKnowledgeRouter.js';
import {
  generateAgentCard,
  generateAiPluginManifest,
  generateCatalogJson,
  generateChangelogJson,
  generateLandingHtml,
  generateLlmsTxt,
  generateLlmsFullTxt,
  generateMcpDiscovery,
  generateMcpServerCard,
  generateSecurityTxt,
  generateOpenApi,
  generateRobotsTxt,
  generateRssFeed,
  generateSitemap,
} from './discovery.js';
import {
  CATALOG_FEEDS,
  generateCatalogFeed,
  generateCatalogFeedIndex,
} from './catalogFeeds.js';
import {
  defaultShareStore,
  renderSharePage,
  isValidSlug,
} from './lib/shareUrl/index.js';
import { getSocialPosts } from './socialFeed.js';
import { createReportingRouter } from './reporting/endpoint.js';
import { z } from 'zod';
import { listAccountants, listAccountantsSchema, getAccountant } from './accountants.js';
import { listApiCatalog, apiCatalogSchema, developerReference } from './apiCatalog.js';
import { renderApiCatalog } from './apiCatalog.js';
import { renderAccountants, renderAccountant, renderPage } from './directoryPages.js';

const PORT = Number(process.env.PORT ?? 8080);
const HOST = process.env.HOST ?? '0.0.0.0';

// ---------------------------------------------------------------------------
// Rate limits
// ---------------------------------------------------------------------------

/**
 * Build a 429 handler that emits an `mcp_rate_limited` telemetry event before
 * sending the rejection response. Replaces the static `message` option;
 * express-rate-limit invokes this with extra args (next, options) we ignore.
 */
function rateLimitHandler(limiter: 'ip' | 'session') {
  return (req: Request, res: Response): void => {
    track(
      'mcp_rate_limited',
      { limiter, country: req.header('cf-ipcountry') ?? 'unknown' },
      req.header('mcp-session-id') ?? 'server',
    );
    res.status(429).json({ error: `Too many requests (${limiter} rate limit).` });
  };
}

// Default keyGenerator in v7+ handles IPv4/IPv6 correctly.
const ipLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120, // 120 requests / minute / IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitHandler('ip'),
});

// /mcp gets its own, looser IP budget. Per-IP is the wrong axis for this
// endpoint: every ChatGPT user arrives from OpenAI's shared egress ranges, so
// one deep-research run (a query fans out into many `fetch` calls) would eat
// the budget for every other ChatGPT user at once — and a 429 mid-research
// does not surface as an error, it silently drops sources from the answer.
// The limit was never what protects the data either: the same catalogs are
// published as unmetered JSON at /catalog/*.json. What it protects is CPU, and
// with the document index cached (src/lib/documents/) a call is a map lookup.
const mcpIpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600, // 600 requests / minute / IP
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitHandler('ip'),
});

const sessionLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300, // 300 requests / minute / session — one session is one client
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: rateLimitHandler('session'),
  keyGenerator: (req) => {
    const sid = req.header('mcp-session-id');
    // No session id yet: key by IP. ipKeyGenerator groups IPv6 by subnet, so a
    // client cannot get a fresh budget from each address it holds.
    return sid ?? `nosession:${ipKeyGenerator(req.ip ?? 'unknown')}`;
  },
});

// ---------------------------------------------------------------------------
// Transport wiring
// ---------------------------------------------------------------------------

interface SessionEntry {
  transport: StreamableHTTPServerTransport;
  createdAt: number;
  lastActiveAt: number;
}
const sessions = new Map<string, SessionEntry>();

// Reap IDLE sessions (no request in >30 min) so memory doesn't grow unbounded.
// The clock is `lastActiveAt`, bumped on every request — NOT `createdAt` — so a
// continuously-used session is never force-closed mid-use. After each sweep,
// emit `mcp_sessions_snapshot` — this turns the live /health gauge into a
// 5-minute-resolution concurrency time series in GA4. `active_sessions` is
// "active in the last <=30 min", not "calling a tool right now"; the count is
// per-process. See strategy doc 73 §6e.
const SESSION_TTL_MS = 30 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of sessions) {
    if (now - entry.lastActiveAt > SESSION_TTL_MS) {
      entry.transport.close().catch(() => {});
      sessions.delete(id);
    }
  }
  // Emitted even when 0 — distinguishes "idle" from "server down" (no event).
  track('mcp_sessions_snapshot', { active_sessions: sessions.size }, 'server');
}, 5 * 60 * 1000).unref();

async function handleMcpRequest(req: Request, res: Response): Promise<void> {
  const sid = req.header('mcp-session-id');
  const entry = sid ? sessions.get(sid) : undefined;

  if (entry) {
    // Known session — bump activity clock and reuse its transport.
    entry.lastActiveAt = Date.now();
    await entry.transport.handleRequest(req, res, req.body);
    return;
  }

  // No matching session. Only an `initialize` request (which carries no session
  // id) may mint a fresh transport. A request bearing an unknown/expired
  // session id is rejected with 400 — minting a phantom transport for it would
  // leak an McpServer per request and return a confusing protocol error.
  if (sid || !isInitializeRequest(req.body)) {
    res.status(400).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Bad Request: no valid session id for a non-initialize request.' },
      id: null,
    });
    return;
  }

  // Country from Cloudflare's edge header — no geo-IP library, no raw IP.
  const country = req.header('cf-ipcountry') ?? 'unknown';
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: () => randomUUID(),
    onsessioninitialized: (id) => {
      const now = Date.now();
      sessions.set(id, { transport, createdAt: now, lastActiveAt: now });
      track(
        'mcp_session_started',
        { session_id: id, country, transport: 'streamable-http' },
        id,
      );
    },
  });
  transport.onclose = () => {
    const closedId = transport.sessionId;
    if (!closedId) return;
    const closing = sessions.get(closedId);
    sessions.delete(closedId);
    track(
      'mcp_session_ended',
      {
        session_id: closedId,
        duration_sec: closing
          ? Math.round((Date.now() - closing.createdAt) / 1000)
          : 0,
      },
      closedId,
    );
  };
  const server = createServer();
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // accurate req.ip behind a load balancer
// gzip/brotli responses (strategy #78). Big payloads shrink dramatically — the
// all-countries voice bundle (~700KB) and the 187-country country_support /
// catalog.json compress ~70-80%. Honors the client's Accept-Encoding and skips
// already-small or already-compressed bodies.
app.use(compression());
app.use(express.json({ limit: '256kb' })); // requests are tiny — cap aggressively

// ---------------------------------------------------------------------------
// CORS
// ---------------------------------------------------------------------------
//
// Claude and ChatGPT reach this server from their own backends, where CORS does
// not apply. Browser-hosted MCP clients (the MCP Inspector, in-page agents) do
// need it, and `Mcp-Session-Id` must be *exposed* or they cannot read the
// session id off the initialize response and every follow-up request 400s.
//
// `*` with no credentials is the correct posture here: the catalog is public,
// there is no auth, and no cookie is ever read — so there is nothing an
// attacker's page could read that it could not fetch itself.
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID, If-None-Match',
  );
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id, WWW-Authenticate, ETag');
  res.setHeader('Access-Control-Max-Age', '86400');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', sessions: sessions.size, shares: defaultShareStore.size });
});

app.get('/info', (_req, res) => {
  res.json({
    name: 'hellobooks-mcp-public',
    version: SERVER_VERSION,
    description:
      'Public read-only MCP server for HelloBooks plans, integrations, country support, compliance, competitors, deadlines, local payment methods, feature catalog data, published articles, and product videos.',
    transport: { http: '/mcp', sse: '/mcp' },
    install: 'claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp',
    connectorUrl: 'https://agents.hellobooks.ai/mcp',
    auth: 'none',
    clients: {
      claude: 'Settings → Connectors → Add custom connector → paste the connector URL (no sign-in).',
      chatgpt: 'Settings → Connectors → paste the connector URL (no authentication). search + fetch are implemented, so deep research and company knowledge work as well as developer mode.',
    },
    docs: 'https://hellobooks.ai/mcp',
    repository: 'https://github.com/Meru-Fin-Tech/HelloBooks-MCP-Public',
    discovery: {
      landing: '/',
      agent_card: '/.well-known/agent.json',
      ai_plugin: '/.well-known/ai-plugin.json',
      mcp: '/.well-known/mcp.json',
      mcp_server_card: '/.well-known/mcp/server-card.json',
      security_txt: '/.well-known/security.txt',
      openapi: '/openapi.json',
      llms_txt: '/llms.txt',
      llms_full_txt: '/llms-full.txt',
      catalog: '/catalog.json',
      catalog_feeds: '/catalog/index.json',
      voice_knowledge_pack: '/kb/voice.json?country=IN',
      changelog: '/changelog.json',
      sitemap: '/sitemap.xml',
      robots: '/robots.txt',
      rss: '/feed.xml',
    },
  });
});

// ---------------------------------------------------------------------------
// Discovery surface
// ---------------------------------------------------------------------------
//
// Static-by-construction generators in ./discovery.ts. Cache headers tuned so
// bots see fresh data within 15 minutes of a deploy and edges stay warm for a
// day. No rate-limiting on these — they are pure-function GETs with no per-
// request state.

const CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=900, stale-while-revalidate=86400',
} as const;

function sendText(res: Response, body: string, contentType: string): void {
  res.setHeader('Content-Type', contentType);
  for (const [k, v] of Object.entries(CACHE_HEADERS)) res.setHeader(k, v);
  res.send(body);
}

function sendJson(res: Response, body: unknown, contentType = 'application/json; charset=utf-8'): void {
  res.setHeader('Content-Type', contentType);
  for (const [k, v] of Object.entries(CACHE_HEADERS)) res.setHeader(k, v);
  res.send(JSON.stringify(body, null, 2));
}

app.get('/', (_req, res) => sendText(res, generateLandingHtml(), 'text/html; charset=utf-8'));
app.get('/llms.txt', (_req, res) => sendText(res, generateLlmsTxt(CATALOG_FEEDS), 'text/plain; charset=utf-8'));
app.get('/llms-full.txt', (_req, res) => sendText(res, generateLlmsFullTxt(CATALOG_FEEDS), 'text/plain; charset=utf-8'));
app.get('/robots.txt', (_req, res) => sendText(res, generateRobotsTxt(), 'text/plain; charset=utf-8'));
app.get('/sitemap.xml', (_req, res) => sendText(res, generateSitemap(CATALOG_FEEDS), 'application/xml; charset=utf-8'));
app.get('/feed.xml', (_req, res) => sendText(res, generateRssFeed(), 'application/rss+xml; charset=utf-8'));
app.get('/openapi.json', (_req, res) => sendJson(res, generateOpenApi(CATALOG_FEEDS)));
app.get('/catalog.json', (_req, res) => sendJson(res, generateCatalogJson()));
app.get('/changelog.json', (_req, res) => sendJson(res, generateChangelogJson()));
app.get('/.well-known/agent.json', (_req, res) => sendJson(res, generateAgentCard()));
app.get('/.well-known/ai-plugin.json', (_req, res) => sendJson(res, generateAiPluginManifest()));
app.get('/.well-known/mcp.json', (_req, res) => sendJson(res, generateMcpDiscovery()));
app.get('/.well-known/mcp/server-card.json', (_req, res) => sendJson(res, generateMcpServerCard()));
// Location reserved by the Server Card spec, with its media type. Must stay above
// the /mcp middleware so a card fetch is not counted or limited as MCP traffic.
app.get('/mcp/server-card', (_req, res) => sendJson(res, generateMcpServerCard(), 'application/mcp-server-card+json'));
app.get('/.well-known/security.txt', (_req, res) => sendText(res, generateSecurityTxt(), 'text/plain; charset=utf-8'));
app.get('/security.txt', (_req, res) => sendText(res, generateSecurityTxt(), 'text/plain; charset=utf-8'));

function parameters(req: Request): Record<string, unknown> {
  const values: Record<string, unknown> = { ...req.query };
  for (const key of Object.keys(values)) {
    if (values[key] === '') delete values[key];
  }
  for (const key of ['page', 'pageSize']) {
    if (typeof values[key] === 'string') values[key] = Number(values[key]);
  }
  if (values.acceptingClients === 'true') values.acceptingClients = true;
  if (values.acceptingClients === 'false') values.acceptingClients = false;
  return values;
}
function asyncRoute(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response) => {
    handler(req, res).catch(error => {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: 'invalid-parameters', issues: error.issues.map(i => ({ path: i.path, message: i.message })) });
      } else {
        res.status(503).json({ error: 'catalog-unavailable', message: 'Please retry shortly.' });
      }
    });
  };
}
app.get('/api/developer-reference.json', (_req, res) => sendJson(res, developerReference));
app.get('/api/catalog.json', asyncRoute(async (req, res) => {
  const result = await listApiCatalog(z.object(apiCatalogSchema).parse(parameters(req)));
  if (req.query.id && !result.entries.length) res.status(404);
  sendJson(res, result);
}));
app.get('/apis', asyncRoute(async (req, res) => {
  const result = await listApiCatalog(z.object(apiCatalogSchema).parse(parameters(req)));
  if (req.query.id && !result.entries.length) res.status(404);
  sendText(res, renderApiCatalog(result, new URL(req.originalUrl, 'http://localhost').searchParams), 'text/html; charset=utf-8');
}));
app.get('/api/accountants.json', asyncRoute(async (req, res) => {
  const result = await listAccountants(z.object(listAccountantsSchema).parse(parameters(req)));
  res.setHeader('Cache-Control', result.status === 'live' ? 'public, max-age=60' : 'no-store');
  res.status(result.status === 'unavailable' ? 503 : 200).json(result);
}));
app.get('/accountants', asyncRoute(async (req, res) => {
  const result = await listAccountants(z.object(listAccountantsSchema).parse(parameters(req)));
  res.setHeader('Cache-Control', result.status === 'live' ? 'public, max-age=60' : 'no-store');
  res.status(result.status === 'unavailable' ? 503 : 200).type('html').send(renderAccountants(result, new URL(req.originalUrl, 'http://localhost').searchParams));
}));
for (const route of ['/api/accountants/:slug.json', '/accountants/:slug']) {
  app.get(route, asyncRoute(async (req, res) => {
    const slug = z.string().regex(/^[a-z0-9][a-z0-9-]*$/).max(200).parse(req.params.slug);
    const result = await getAccountant({ slug });
    res.setHeader('Cache-Control', result.status === 'live' ? 'public, max-age=60' : 'no-store');
    res.status(result.found ? 200 : result.status === 'live' ? 404 : 503);
    if (route.startsWith('/api/')) res.json(result);
    else res.type('html').send(result.firm ? renderAccountant(result.firm, result.error)
      : renderPage('Accountant profile', `<h1>${result.status !== 'live' ? 'Directory temporarily unavailable' : 'Profile not found'}</h1><p><a href="/accountants">Browse the directory</a></p>`));
  }));
}

// ---------------------------------------------------------------------------
// Per-catalog JSON feeds — the API-based source-of-truth surface.
// ---------------------------------------------------------------------------
//
// Every catalog the MCP serves over JSON-RPC is also published here as a plain
// HTTP GET JSON endpoint generated from the same src/data/* modules, so the
// marketing website (and AI crawlers) can consume the data via API instead of
// keeping drift-prone copies. See ./catalogFeeds.ts. Index lists them all.

app.get('/catalog/index.json', (_req, res) => sendJson(res, generateCatalogFeedIndex()));
for (const feed of CATALOG_FEEDS) {
  app.get(`/catalog/${feed.slug}.json`, (_req, res) => {
    const body = generateCatalogFeed(feed.slug);
    if (!body) {
      res.status(404).json({ error: 'unknown-catalog' });
      return;
    }
    sendJson(res, body);
  });
}

// ---------------------------------------------------------------------------
// Voice knowledge pack — precompiled per-country facts for AI phone agents.
// ---------------------------------------------------------------------------
//
// Fetched once per call (ETag-revalidated) by HelloCRM's AI caller, never
// queried mid-call. See ./voiceKnowledge.ts and ./voiceKnowledgeRouter.ts.
app.use('/kb', ipLimiter, createVoiceKnowledgeRouter());

// ---------------------------------------------------------------------------
// Share-URL surface — minted by analytical MCP tools, rendered here.
// ---------------------------------------------------------------------------
//
// Slugs are 12 chars from a 56-char alphabet (collision-resistant). Payloads
// live in an in-memory store with a 7-day TTL; periodic sweep below keeps
// memory bounded. See src/lib/shareUrl/.

const SHARE_SWEEP_MS = 15 * 60 * 1000;
setInterval(() => defaultShareStore.sweepExpired(), SHARE_SWEEP_MS).unref();

app.get('/r/:slug', (req, res) => {
  const slug = req.params.slug;
  if (!isValidSlug(slug)) {
    res.status(400).type('text/html; charset=utf-8').send(renderShareError('Invalid share link', 'The link format is not valid.'));
    return;
  }
  const payload = defaultShareStore.get(slug);
  if (!payload) {
    res.status(404).type('text/html; charset=utf-8').send(renderShareError('Share not found', 'This analysis has expired or never existed. Share links live for 7 days from creation.'));
    return;
  }
  const host = req.get('host') ?? 'agents.hellobooks.ai';
  const proto = req.header('x-forwarded-proto') ?? (req.secure ? 'https' : 'http');
  const shareUrl = `${proto}://${host}/r/${slug}`;
  // Public cacheable for a short window — payload is fixed for the slug's
  // lifetime so any GET in the next 5 min can be served from edge.
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.type('text/html; charset=utf-8').send(renderSharePage(payload, { shareUrl }));
});

function renderShareError(title: string, message: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} — HelloBooks AI Agent</title><meta name="robots" content="noindex"><style>body{font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;max-width:560px;margin:80px auto;padding:0 24px;color:#0f172a;line-height:1.6}h1{font-size:24px;margin-bottom:8px}p{color:#64748b}a{color:#2563eb;text-decoration:none;font-weight:500}</style></head><body><h1>${title}</h1><p>${message}</p><p><a href="https://hellobooks.ai/mcp">Learn about HelloBooks AI Agent &rarr;</a></p></body></html>`;
}

// ---------------------------------------------------------------------------
// Protected internal reporting surface (optional, GA4 Data API reader).
// ---------------------------------------------------------------------------
//
// Disabled by default: createReportingRouter() returns null unless BOTH the
// Data API service-account credentials AND GA4_REPORTING_TOKEN are configured.
// When enabled it serves read-only MCP usage reports behind a bearer token.
// See src/reporting/endpoint.ts and docs/MCP_ANALYTICS_REPORTING.md.
const reportingRouter = createReportingRouter();
if (reportingRouter) {
  app.use('/internal/analytics', ipLimiter, reportingRouter);
  process.stdout.write('GA4 reporting endpoint enabled at /internal/analytics\n');
}

// Analytics first in the /mcp chain so even rate-limited (429) responses are
// recorded. The middleware only registers a `res.finish` listener and calls
// next() — it never blocks or short-circuits the request. See
// src/middleware/mcpAnalytics.ts and docs/MCP_ANALYTICS.md.
app.use('/mcp', mcpAnalytics, mcpIpLimiter, sessionLimiter);
app.post('/mcp', (req, res) => {
  handleMcpRequestFailure(req, res, 'MCP error');
});
app.get('/mcp', (req, res) => {
  handleMcpRequestFailure(req, res, 'MCP SSE error');
});
// Session termination (MCP spec: DELETE with a session id). Without this route
// Express answers 404 and a well-behaved client logs a failure on disconnect.
app.delete('/mcp', (req, res) => {
  handleMcpRequestFailure(req, res, 'MCP session-delete error');
});

function handleMcpRequestFailure(req: Parameters<typeof handleMcpRequest>[0], res: Parameters<typeof handleMcpRequest>[1], label: string): void {
  handleMcpRequest(req, res).catch((err) => {
    if (!res.headersSent) {
      res.status(500).json({ error: 'mcp-handler-failure' });
    }
    process.stderr.write(`${label}: ${err}\n`);
  });
}

// Start the social feed's first background load now, so early callers see posts.
getSocialPosts();

app.listen(PORT, HOST, () => {
  process.stdout.write(`hellobooks-mcp-public listening on http://${HOST}:${PORT}\n`);
});
