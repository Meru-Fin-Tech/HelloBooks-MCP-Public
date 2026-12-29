# HelloBooks Public MCP Server

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-meru-fin-tech-hellobooks-mcp-public-e8629f1b/badge.svg)](https://www.tensorblock.co/mcp/servers/github-meru-fin-tech-hellobooks-mcp-public-e8629f1b)

A public, read-only [Model Context Protocol](https://modelcontextprotocol.io) server
that lets AI agents answer questions about HelloBooks accurately — pricing, integrations,
country support, compliance frameworks — instead of relying on stale web snippets.

> This is the **public** server. It exposes only marketing-derived, public-domain data.
> The authenticated MCP server that reads a customer's books lives in
> [`AI-MCP-Hellobooks`](https://github.com/Meru-Fin-Tech/AI-MCP-Hellobooks).

## Developer Portal

Use [API catalog](https://agents.hellobooks.ai/apis) to search every public HTTP
endpoint, registered MCP tool, and operation in the generated accounting API
reference. Open an entry for its parameters, authorization requirements, request
example and full published schema. Accounting calls use company-scoped OAuth at
the documented API host.

The [accountant directory](https://agents.hellobooks.ai/accountants) includes all
published firms and full public profiles. Availability is a filter, so firms not
accepting new clients are still accessible. The `list_accountants`,
`get_accountant`, and `list_api_catalog` tools expose these surfaces over MCP.
See [API and directory documentation](docs/API_DIRECTORY.md) for endpoints,
pagination, freshness and reference maintenance.

Build an integration with the [HelloBooks Developer Portal](https://developer.hellobooks.ai/).
The [API documentation](https://developer.hellobooks.ai/docs/overview) covers
registering an app, connecting a company with OAuth, and testing with an India sandbox.
The public MCP endpoint below provides product information to AI agents; company
API access is configured through the Developer Portal.

## Install

### Claude Code / Claude Desktop / Cursor

```bash
claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp
```

Or, for local development:

```bash
claude mcp add hellobooks-local node /path/to/HelloBooks-MCP-Public/dist/stdio.js
```

### Add by URL (Claude and ChatGPT connectors)

One URL, no sign-in, for both products:

```
https://agents.hellobooks.ai/mcp
```

- **Claude** (claude.ai / Desktop) — Settings → Connectors → *Add custom connector*, paste the
  URL, authentication **No sign in**. Streamable HTTP; the server must stay reachable from
  Anthropic's IP ranges.
- **ChatGPT** — Settings → Connectors, paste the URL, authentication **No authentication**.
  Works in Developer Mode (all tools) *and* in deep research / company knowledge, because
  the server implements OpenAI's two-tool retrieval contract: `search` returns
  `{ results: [{ id, title, url }] }` and `fetch` resolves one of those ids into
  `{ id, title, text, url, metadata }`. Every document carries a non-empty `url`, so answers
  come back cited.

Verify a URL install without a client:

```bash
curl -s -X POST https://agents.hellobooks.ai/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}'
```

Note the `Accept` header: per the MCP spec the server answers `406` unless the client accepts
**both** `application/json` and `text/event-stream`. Claude and ChatGPT both send both.

### Agent frameworks & SDKs

The same one URL (`https://agents.hellobooks.ai/mcp`, no sign-in) loads into every major
agent runtime. Copy-paste cards:

**Anthropic Claude Agent SDK** — attach as a remote MCP server:

```python
from claude_agent_sdk import ClaudeAgentOptions, query

options = ClaudeAgentOptions(
    mcp_servers={
        "hellobooks": {"type": "http", "url": "https://agents.hellobooks.ai/mcp"}
    },
    allowed_tools=["mcp__hellobooks__search", "mcp__hellobooks__fetch"],
)
async for msg in query(prompt="What does HelloBooks cost in India?", options=options):
    print(msg)
```

Claude Code uses the same transport: `claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp`.

**OpenAI Agents / Responses API** — hosted remote MCP tool:

```python
from openai import OpenAI

client = OpenAI()
resp = client.responses.create(
    model="gpt-4.1",
    input="Compare HelloBooks to Xero on pricing.",
    tools=[{
        "type": "mcp",
        "server_label": "hellobooks",
        "server_url": "https://agents.hellobooks.ai/mcp",
        "require_approval": "never",
    }],
)
print(resp.output_text)
```

**LangChain / LangGraph** — via `langchain-mcp-adapters`:

```python
from langchain_mcp_adapters.client import MultiServerMCPClient

client = MultiServerMCPClient({
    "hellobooks": {"transport": "streamable_http", "url": "https://agents.hellobooks.ai/mcp"},
})
tools = await client.get_tools()  # hand these to any LangGraph/LangChain agent
```

**Cursor / VS Code (GitHub Copilot agent mode) / Windsurf / Cline** — add to the client's
MCP config (e.g. `.cursor/mcp.json` or `.vscode/mcp.json`):

```json
{ "mcpServers": { "hellobooks": { "url": "https://agents.hellobooks.ai/mcp" } } }
```

**LlamaIndex** — `llama-index-tools-mcp`:

```python
from llama_index.tools.mcp import BasicMCPClient, McpToolSpec

tools = McpToolSpec(client=BasicMCPClient("https://agents.hellobooks.ai/mcp")).to_tool_list()
```

**CrewAI** — via `crewai-tools` `MCPServerAdapter`:

```python
from crewai_tools import MCPServerAdapter

with MCPServerAdapter({"url": "https://agents.hellobooks.ai/mcp", "transport": "streamable-http"}) as tools:
    ...  # give `tools` to a CrewAI Agent
```

**AutoGen** — `autogen-ext` MCP tools: load with `mcp_server_tools(StreamableHttpServerParams(url="https://agents.hellobooks.ai/mcp"))`.

**n8n / Make / Zapier** — add an *MCP Client* node (n8n) or a custom MCP connection pointing at
`https://agents.hellobooks.ai/mcp` (no credentials). Use it in a no-code flow to answer
pricing/compliance questions or enrich records.

**Voice agents (Vapi / Retell / ElevenLabs)** — these don't call the MCP mid-call; instead load
the precompiled per-country voice pack once into the system prompt:
`GET https://agents.hellobooks.ai/kb/voice.txt?country=IN` (≈850–1,350 tokens). See
[Voice knowledge pack](#voice-knowledge-pack-for-ai-phone-agents).

All reads are public and read-only; no API key is required for any of these.

## Tools

| Tool | Description |
| --- | --- |
| `search` | OpenAI connector contract. Free-text search across every public catalog; returns citable document ids as `{ results: [{ id, title, url }] }`. Ranking reuses `feature_search`. |
| `fetch` | OpenAI connector contract. Resolves one document id from `search` (e.g. `plan:pro`, `deadline:IN:gstr-3b`, `competitor:xero`) into `{ id, title, text, url, metadata }`. |
| `list_plans` | All HelloBooks plans (Free, Starter, Pro, Business, Scale, the India-only yearly-billed Invoicing rung, Partner Program) + Warehouse / Manufacturing add-ons. Optional `country` and `plan` filters; non-priced supported countries return USD/default fallback pricing with metadata. |
| `industry_bookkeeping_faq` | How to keep the books for an industry: costing, inventory, revenue recognition, accounts, KPIs and seven FAQ sections. Pass `industry` (id or name) or a free-text `query`; optional `country`, `section`. |
| `list_industries` | The industries in the chart-of-accounts catalog. Optional `sector`, `country`, `query` filters. |
| `list_integrations` | Banks, payments, payroll, time tracking, shipping, tax-compliance, accounting sync, ecommerce, CRM, storage (Drive/OneDrive), freelance (Upwork). Optional `category`, `country`, `status` filters. |
| `country_support` | Country support matrix for all 187 public country hubs, with detailed compliance rows where separately curated. |
| `compliance_capabilities` | For a given country, the supported compliance frameworks with version + cert info. |
| `list_competitors` | Competitor positioning (QuickBooks, Xero, FreshBooks, Wave, Zoho Books, Tally) with where HelloBooks wins, where the competitor wins, and pricing notes. Optional `country`, `tier`, and `id` filters. |
| `compliance_deadlines` | When statutory returns and payroll filings are due, per country. Covers IN (GSTR-1/3B/9/9C, CMP-08, Form 24Q, Form 16, PF ECR, ESI), AU (BAS, STP, Super Guarantee), GB (VAT MTD, RTI, Self Assessment), US (1099-NEC/MISC, W-2, Form 941/940), CA (T4, GST/HST), SG (GST F5/F8), NZ (GST101A), AE (VAT 201). Optional `country`, `frequency`, and `form` filters. Dates rotate annually — every response carries a disclaimer with per-deadline `source` URLs. |
| `local_payment_methods` | Local bank-rail / wallet payment methods (UPI, BACS, PayID, BPAY, ACH, RTP, Zelle, PayNow, FAST, Interac, …) with rail speed, use-cases, authority, and HelloBooks support level. Optional `country`, `useCase`, `rail`, and `id` filters. |
| `feature_search` | Free-text search across the marketing feature catalog, plan features, integrations, country features, compliance frameworks, competitor positioning, statutory deadlines, local payment methods, published articles, India HSN/SAC codes, and help-centre guides. Queries like `vs Xero`, `QuickBooks alternative`, `when is GSTR-3B due`, `UPI invoice cap`, `do you have a blog on 1099`, or `agentic accounting` surface the matching entry at the top. |
| `search_docs` | Search the HelloBooks help knowledge base (how-to guides and help articles). Returns ranked passages with citable `hellobooks.ai/docs` URLs. Optional `limit`. |
| `search_hsn` | India GST HSN (goods) and SAC (service) lookup by code or description, with the GST rate and a `rateNote` where a heading has split rates. A curated common-codes set, not the full HSN master. Optional `kind`, `limit`. |
| `list_features` | Full 96-feature marketing catalog. Filter by `category`, `tier`, `status`, `marketedOnly`, or substring `query`. |
| `list_feature_categories` | The 13 feature categories on the marketing site with per-category counts by status (live/beta/planned). |
| `how_ai_assistant_helps` | How HelloBooks and its in-app AI assistant help a specific business: capabilities by business area, each marked as done by the AI alone, with your approval, as a co-pilot, or by you. Optional `businessDescription`, `area`, and `autonomy`. Replaces `how_munimji_helps`, which still works but is deprecated. |
| `list_social_posts`, `search_social_posts` | HelloBooks LinkedIn company-page posts, once the marketing feed carries them |
| `list_articles` | Published content on hellobooks.ai — head-to-head compare pages, country guides, curated flagship posts, and sitemap-discovered blog posts. Optional `country`, `tag`, `query`, `limit` filters. |
| `list_videos` | HelloBooks product videos — live-indexed from the official [@hellobooksai](https://www.youtube.com/@hellobooksai) YouTube channel when configured (see [YouTube integration](#youtube-video-integration)), otherwise the curated marketing catalog. Each video returns title, description, category, publish date, duration, tags (when available), watch/embed URLs and thumbnail. Optional `category` (demo / features / overview), `channel`, `featuredOnly`, `query`, `limit`. Every response carries `dataSource` (`youtube-live` or `static-fallback`). |
| `search_videos` | Search the video catalog by keyword or topic (e.g. "import bank statements", "GST accounting", "invoicing tutorial"), ranked by how well each video's own title, topic, description and tags match. A literal metadata match — never a claim about what a video teaches. Optional `category`, `channel`, `limit`. |
| `get_video_details` | Full metadata for one video by YouTube `id` or marketing watch-page `slug`. Returns found:false with close suggestions when nothing matches. |
| `list_channels` | The official HelloBooks YouTube channels — main plus USA, India, UK, Australia and UAE — with URL and how many videos are indexed from each. Optional `country`. A channel's `id` works as the `channel` filter on `list_videos`, `search_videos` and `get_latest_videos`. |
| `get_latest_videos` | The most recently published videos, newest first — live from the channel when configured, otherwise the newest curated videos. Optional `limit` (default 5), `category`. |
| `list_tax_rates` | Statutory tax-rate slabs by jurisdiction — IN GST (5/12/18/28 + zero + exempt + composition trader/manufacturer/restaurant), UK VAT (20/5/zero/exempt), AU GST (10/GST-free), US state-administered summary, CA GST 5% + zero-rated + exempt + HST (ON 13%, NS 14%, Atlantic 15%) + PST (BC 7%, SK 6%) / RST (MB 7%) / QST (QC 9.975%), SG GST 9%, NZ GST 15%, AE VAT 5%. Filter by `country`, `taxType` (GST/VAT/Sales-Tax/HST/PST/QST/…), or `scheme` (standard/reduced/zero/exempt/composition/cess). Every entry carries an effective-from date and a `source` URL — confirm before quoting. Also returns `defaultTaxCodes` — the tax codes HelloBooks seeds for a new entity in the country (Canada today: 16 codes — GST-FED, GST-ZERO, GST-EXEMPT, HST-ON/NS/NB/PE/NL, PST-BC, PST-SK, RST-MB, QST-QC and the GST+provincial combined codes), each component linked to the statutory row it implements. |
| `lookup_tax_rate` | Pick a single statutory rate by exact `id` (e.g. `IN-standard-18`) or by `country` + free-text `category` (e.g. "office supplies", "restaurant", "exports"). Returns the matched rate, score, source URL, and `hellobooksTaxCodes` — the default HelloBooks tax codes that implement that rate (e.g. `CA-gst-5` → GST-FED plus the GST+PST/RST/QST combined codes). For Canada, name the province in `category`. |
| `check_integration` | Deterministic "does HelloBooks work with `<bank/app/service>`?" Matches a named provider (Stripe, HDFC, Shopify, QuickBooks…) against the integrations catalog and returns a supported yes/no with rollout status, or the closest suggestions. |
| `next_deadlines` | Time-aware "what's due next?" — upcoming statutory filings sorted soonest-first with a computed `nextDue` date and `daysUntil`. Optional `country`, `withinDays`, `limit`, `asOf`. Entries that can't be placed to a date return `scheduleVaries`. |
| `recommend_plan` | Recommend the lowest-priced eligible tier (Free→Scale) for a business, scored against `needs` and `estimatedAnnualTransactions`, with a full ranked breakdown. Heuristic over published feature bullets, not a quote. |
| `estimate_annual_cost` | Itemized first-year cost of ownership from HelloBooks' own list prices: plan (annual/monthly) + add-ons + one-time credit packs, in local currency, with the annual-vs-monthly saving. |
| `compare_plans` | Side-by-side diff of two tiers (e.g. Pro vs Business): price + delta, AI credits, transaction limits, and features shared / unique to each. |
| `supported_currencies` | Which currencies HelloBooks bills and keeps books in — all 8 priced regions bill plans in their own currency (the UK, Singapore and New Zealand since 9 Dec 2026), other supported countries bill in USD while books run locally, and one-off AI credit packs are charged in USD outside the US and India. Grouped by currency, or per `country`. |
| `explain_term` | Plain-language definitions of accounting/tax/compliance terms (accrual, GSTR-3B, input tax credit, P&L, BAS, 1099…) from a curated glossary scoped to the IN/UK/AU/US/CA regimes, with related terms. |
| `onboarding_support` | The paid 1:1 onboarding offer (India ₹5,000 / US $300 for 10 hours, India/US only), what it covers, the always-included support, and the separate done-for-you migration note per country. |

## Voice knowledge pack (for AI phone agents)

Precompiled, per-country facts an AI caller loads **once per call** and keeps in its system prompt — no retrieval mid-call. About 850–1,350 tokens per country.

| Endpoint | Returns |
|---|---|
| `GET /kb/voice.json?country=IN` | structured pack: plans + prices for that country, the currency actually charged, onboarding support offer, included support, GST / local compliance + due dates, guardrails, call goals, and `text` (the prompt-ready block) |
| `GET /kb/voice.json` (no `country`, or `country=all`) | **every supported country in one response**: `{ version, generatedAt, factsAsOf, countries, packs: { IN: {...}, US: {...}, ... } }` — for syncing the whole knowledge base at once (~700 KB; revalidate with `If-None-Match`). Put only the customer's own country pack in a call prompt. |
| `GET /kb/voice.txt?country=IN` | just the prompt-ready text (omit `country` for all countries) |
| `POST /kb/refresh` | re-pull live pricing now (`Authorization: Bearer $HELLOBOOKS_KB_REFRESH_TOKEN`; 404 when the env var is unset) |

Caching: `ETag` is the content hash (`version`), so send `If-None-Match` and re-download only on a 304 miss. Every response carries `X-KB-Facts-As-Of` (when pricing last changed) and `X-KB-Generated-At`. Prices come from the live hellobooks.ai pricing feed; the onboarding offer and call rules live in `src/data/onboardingSupport.ts` and `src/voiceKnowledge.ts` and change by commit.

## Resources

| URI | Description |
| --- | --- |
| `hellobooks://about` | Markdown product summary. |
| `hellobooks://changelog` | Recent release notes as JSON. |
| `hellobooks://feature-catalog` | Full marketing feature catalog (96+ features across 13 categories) as JSON. |
| `hellobooks://ebook/the-intelligent-ledger` | Free e-book *The Intelligent Ledger: How AI Is Rewiring Fintech*: summary, sourced figures, contents, and PDF/EPUB links. |

## Prompts

Curated one-click flows (MCP `prompts/`) that wrap the tools above, so clients like Claude and
Cursor can offer them as actions. Argument values (country, competitor, integration) autocomplete.

| Prompt | Wraps |
| --- | --- |
| `which_plan_for_me` | `recommend_plan` + `estimate_annual_cost` |
| `compare_to_competitor` | `list_competitors` + `feature_search` + `list_plans` |
| `whats_due_next` | `next_deadlines` |
| `integration_and_payments_check` | `check_integration` + `local_payment_methods` |

## Security posture

- **Read-only by construction.** No tool mutates state. No tool reaches a customer system.
- **Public data only.** All catalog content is sourced from the public marketing site.
- **No authentication.** Intentional — this is a knowledge endpoint.
- **Rate-limited.** 120 req/min per IP, 60 req/min per session.
- **Audit gate.** `npm run audit:public-data` blocks deploys if any PII / auth token strings appear in `src/data/`.

## Development

```bash
npm install
npm run dev         # HTTP server on :8080 with watch mode
npm run dev:stdio   # stdio transport for local MCP client testing
npm test            # node:test runner
npm run build
npm run audit:public-data
```

Continuous integration runs on Jenkins (see `Jenkinsfile`). A GitHub-native CI
workflow that runs lint, the public-data audit, build, and the full test suite on
every push and PR is provided as [`docs/ci.yml.example`](docs/ci.yml.example) —
move it to `.github/workflows/ci.yml` to enable PR status checks.

### Project layout

```
src/
  data/             # Static catalogs — plans, integrations, countries, articles, about
  tools/            # One file per MCP tool
  resources/        # MCP resource registry
  server.ts         # MCP server factory (wires tools + resources)
  http.ts           # Streamable HTTP transport with rate limiting
  stdio.ts          # stdio transport entry point
test/
  tools.test.ts
  resources.test.ts
  public-data.test.ts  # Audit gate
scripts/
  audit-public-data.ts  # CI-callable audit
```

## Deployment

Containerised — see `Dockerfile`. Designed to run behind a TLS-terminating load balancer.
Set `PORT` and `HOST` via environment.

Optional anonymous usage telemetry (Layer-2 server-side analytics) is sent to GA4 via
the Measurement Protocol when `GA4_MEASUREMENT_ID` and `GA4_API_SECRET` are both set —
see `.env.example` and `src/analytics.ts`. Leave them unset and the server runs with
telemetry fully disabled. No customer data, request bodies, tool-argument values, or
IP addresses are ever sent — only anonymous counts. See strategy doc 73.

```bash
docker build -t hellobooks-mcp-public .
docker run -p 8080:8080 hellobooks-mcp-public
```

### YouTube video integration

The video tools (`list_videos`, `search_videos`, `get_video_details`,
`get_latest_videos`) can index the official HelloBooks channels live via the
**YouTube Data API v3**. Set the API key and one of the channel vars to turn it on:

| Env var | Purpose |
| --- | --- |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key (Google Cloud → APIs & Services → Credentials). Server-side only — read from env, never returned in any MCP response, never in client code. Restrict it to the YouTube Data API. |
| `YOUTUBE_CHANNEL_ID` | The channel's `UC…` id for @hellobooksai (not the `@handle`). |
| `YOUTUBE_CHANNEL_IDS` | Several channels, as comma-separated `channelId:label` pairs: `UCxxx:main,UCyyy:usa`. Labels: `main`, `usa`, `india`, `uk`, `australia`, `uae`. Replaces `YOUTUBE_CHANNEL_ID`, so include `main`. Invalid pairs are skipped with a warning in the log. |

Behaviour:

- **Key and a channel set** → the server resolves each channel's uploads playlist, pages
  through every **public** upload, indexes it (title, description, publish date,
  duration, tags, thumbnail), de-duplicates, and enriches any video that also
  appears on the marketing site with its `hellobooks.ai/videos/<slug>` watch
  page. Responses carry `dataSource: "youtube-live"`. If one channel fails, it
  keeps its last-good videos and is retried after 30 min.
- **Either unset** (the default) → the tools serve the curated catalog baked
  into the image with **no outbound YouTube calls** (`dataSource:
  "static-fallback"`). The curated set is always the fallback.
- The index is **cached** (6h TTL, refresh attempted at most every 30 min in the
  background) — YouTube is never called per request, and quota use is ~20 units
  per refresh for the main channel (~420 videos) and a few for each other one, well inside the default 10,000/day.
- All calls are **read-only** GETs (`channels.list` → `playlistItems.list` →
  `videos.list`). No uploads, edits, or deletes.
- Verify a configured key end-to-end with `npm run check:youtube` (reports the
  indexed count and a sample; needs the env vars; makes no changes).

Like the GA4 secrets, these are injected by the Jenkins deploy job (via the
`.env` credentials file), not committed. See `.env.example` and
`src/youtubeFeed.ts`.

## Discoverability

- Listed in the [MCP registry](https://github.com/modelcontextprotocol/registry).
- Linked from the marketing site footer and `/mcp` page.
- Referenced in `https://hellobooks.ai/llms.txt`.
- Self-describing grounding files at the origin: `/llms.txt` (index) and `/llms-full.txt`
  (long-form — every tool, prompt, and the full changelog in one fetch).
- Security contact at `/.well-known/security.txt` (RFC 9116); telemetry scope documented in
  [`docs/TELEMETRY_PRIVACY.md`](docs/TELEMETRY_PRIVACY.md).

## License

MIT — see `LICENSE`.
