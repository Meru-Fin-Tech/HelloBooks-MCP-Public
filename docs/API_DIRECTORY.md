# APIs and accountant directory

The agents site is the entry point for HelloBooks API discovery and published
accountant profiles.

| Surface | URL |
| --- | --- |
| Searchable API catalog | `/apis` |
| API catalog JSON | `/api/catalog.json` |
| Complete accounting OpenAPI reference | `/api/developer-reference.json` |
| Accountant directory | `/accountants` |
| All accountant profiles | `/api/accountants.json` |
| One full profile | `/api/accountants/{slug}.json` |

Both list APIs accept `page` (default 1) and `pageSize` (maximum 100). Follow
`nextPage` until it is `null`; `total` counts every matching record. Accountants
accept `query`, `country`, `city`, `specialty`, and `acceptingClients`. Omit
availability to include all published firms. API entries accept `query`, `kind`
(`public`, `mcp`, `accounting`), and `id`; `id` returns the complete contract.

MCP tools: `list_accountants`, `get_accountant`, `list_api_catalog`, and
`authenticated_surface`. Connect
the client to `https://agents.hellobooks.ai/mcp` before calling them.

## Sources and freshness

Accountants come from `https://hellobooks.ai/api/feed/accountants.json` with a
five-minute cache and a ten-second timeout. `status` is `live`, `stale`, or
`unavailable`. An unavailable cold source returns HTTP 503; an outage with cached
profiles returns explicitly stale data. A successful empty source replaces old
profiles. Only published public fields are returned. The operator can set
`HELLOBOOKS_MCP_ACCOUNTANTS_FEED_URL` for an isolated test source.

Accounting definitions are a versioned snapshot of the generated Auth-V3 public
OpenAPI, including operations outside the portal sidebar. The catalog reports
the source commit and import timestamp. No credentials or customer records are
included. Undefined field contracts remain marked unpublished; the reference is
not a claim that every operation has been exercised in a deployed environment.

`authenticated_surface` and `/catalog/authenticated-surface.json` derive their REST
half from the same snapshot. Their MCP half is a hand-kept list of tool names in
`src/data/authenticatedSurface.ts`; compare it with the authenticated server's
`tools/list` when that server changes.

Refresh from the canonical generated specification and the published portal
catalog, after verifying both belong to the same source revision:

```sh
node scripts/sync-developer-reference.mjs --spec path/to/public-api.openapi.json --portal-catalog path/to/published-api-catalog.json --source-commit COMMIT_SHA
```

The importer checks every published method/path/summary against the specification
before writing either snapshot. The test suite checks exhaustive operation and
MCP-tool coverage. Public product feeds are generated from the existing registry.

## Delivery contract

- Browse and search public JSON APIs, MCP tools, and the developer API reference.
- Link to documentation, authentication instructions, and request examples.
- Browse every published accountant, including firms not accepting new clients.
- Return all published profile fields, with filters and explicit pagination.
- Use the marketing directory feed as the source; report unavailable or stale
  data honestly, and preserve an authoritative empty result.
- Keep accounting API execution behind its existing OAuth and tenant controls.

The companion website PR switches the marketing feed from its build snapshot to
the live published-directory loader and follows every source page. Deploy that
repair first to populate the agents directory from current firms.

## Browser verification

Start the built MCP server and the repaired website feed (ports 4188 and 4189 by default), then run `node scripts/verify-directory.mjs` with Playwright and its three browsers installed. Set `MCP_ORIGIN`, `ACCOUNTANTS_FEED_URL`, `FEED_HEAD` and `EVIDENCE_DIR` for another environment. `PLAYWRIGHT_MODULE` can point to an existing installed Playwright module. The check uses the real feed and MCP transport and writes screenshots plus `browser.json`. It fails when any engine or journey fails.

The feed must explicitly declare `complete: true`, `dataSource: live` and an exact `firmCount`. Older feeds without that metadata return an unavailable result; deploy website PR956 first. A missing slug in stale data returns HTTP503 and MCP `found: null`, since current absence cannot be established. Public provenance always identifies the public website feed, regardless of private fetch configuration.
