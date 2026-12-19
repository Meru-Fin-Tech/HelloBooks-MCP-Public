# Publishing to the MCP registry & directories

This server is listed on the **official MCP registry**
(`registry.modelcontextprotocol.io`). Most third-party directories
(Glama, mcp.so, PulseMCP, mcpservers.org) mirror that registry, so keeping the
official entry fresh is what keeps the ecosystem fresh.

> **Current state:** the live endpoint is **v1.10.0**, but the official registry
> entry is stale at **v0.7.0** (under an orphaned namespace — see below).
> Re-publishing fixes both and cascades to the third-party directories.

## Fastest refresh right now (one-time, manual)

From a machine logged in to GitHub as a `Meru-Fin-Tech` org member:

```bash
# macOS/Linux
brew install mcp-publisher            # or download from the registry releases
mcp-publisher login github            # browser OAuth, one time
mcp-publisher validate server.json
mcp-publisher publish server.json
```

The registry checks that the authenticated identity owns the
`io.github.meru-fin-tech/*` namespace in `server.json`, then the entry goes
live immediately at v1.10.0.

## Durable path (keyless CI — recommended)

`docs/publish-mcp-registry.yml.example` is a ready GitHub Actions workflow that
publishes `server.json` via **keyless GitHub OIDC** — no secret, no stored
token. Activate it once:

```bash
git mv docs/publish-mcp-registry.yml.example .github/workflows/publish-mcp-registry.yml
git commit -m "ci: activate MCP registry publish workflow" && git push
```

> Moving a file into `.github/workflows/` requires a token with the `workflow`
> scope — that is why it ships as an example file (same convention as the other
> `docs/*.yml.example` workflows in this repo).

Once active:

- **Trigger:** a published GitHub Release, or **Actions → Run workflow**.
- **Auth:** the workflow's OIDC identity proves `Meru-Fin-Tech` org membership,
  which owns the namespace. `id-token: write`, nothing stored.
- **Behaviour:** installs pinned `mcp-publisher`, validates, logs in via OIDC,
  `publish --skip-existing` (re-running a version is a no-op, not a failure).

For a routine release: bump `version` in **both** `server.json` and
`package.json`, merge to `main`, cut a GitHub Release `vX.Y.Z` — it publishes
automatically.

## Namespace note (one-time cleanup)

The canonical entry is `io.github.meru-fin-tech/hellobooks-public`. An older
entry, `io.github.HelloBooksAIAgents/hellobooks-mcp` (v0.7.0), was published
under a different GitHub identity and is now orphaned. It can only be
deprecated by whoever controls the `HelloBooksAIAgents` GitHub account:

```bash
mcp-publisher status --status deprecated \
  --message "Superseded by io.github.meru-fin-tech/hellobooks-public" \
  io.github.HelloBooksAIAgents/hellobooks-mcp 0.7.0
```

## Third-party directories

| Directory | Mechanism | Action |
|---|---|---|
| Glama | Auto-syncs from GitHub + official registry | Self-refreshes; optionally "claim" via GitHub sign-in |
| mcp.so | Mirrors official registry | Self-refreshes |
| PulseMCP | Crawls + mirrors registry | Self-refreshes; update-request form if still stale |
| mcpservers.org | PR to their list repo | One-time PR if not already present |

Verify the live entry after publishing:

```bash
curl -s "https://registry.modelcontextprotocol.io/v0/servers?search=hellobooks" | jq
```
