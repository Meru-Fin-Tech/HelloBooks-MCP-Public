# Publishing to the MCP registry & directories

This server is listed on the **official MCP registry**
(`registry.modelcontextprotocol.io`). Most third-party directories
(Glama, mcp.so, PulseMCP, mcpservers.org) mirror that registry, so keeping the
official entry fresh is what keeps the ecosystem fresh.

> **State on 2026-12-28:** the live endpoint is **v1.10.0**, but the official registry
> entry is stale at **v0.7.0** (under an orphaned namespace — see below).
> Publishing adds a current entry under our own namespace; the old one stays
> listed until it is deprecated.

## Fastest refresh right now (one-time, manual)

`Meru-Fin-Tech` is a personal GitHub account, not an organization, so this has to
be done by someone who can sign in to GitHub **as `Meru-Fin-Tech`**. Collaborators
on the repo only get their own `io.github.<login>/*` namespace and are refused;
they can use the workflow below instead.

```bash
# macOS/Linux
brew install mcp-publisher            # or download from the registry releases
mcp-publisher login github            # approve in the browser as Meru-Fin-Tech
mcp-publisher validate server.json
mcp-publisher publish server.json
```

The registry checks that the signed-in account owns the
`io.github.Meru-Fin-Tech/*` namespace in `server.json` (case-sensitive), then the entry goes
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
- **Auth:** the OIDC token names the repository owner, `Meru-Fin-Tech`, which owns
  the namespace. `id-token: write`, nothing stored. Anyone who can run workflows
  in this repo can publish; they do not need the `Meru-Fin-Tech` login.
- **Behaviour:** installs a pinned, checksum-verified `mcp-publisher`, validates,
  logs in via OIDC, `publish --skip-existing`. Re-running an identical version is
  a no-op; changing `server.json` without a new version fails.

For a routine release: bump `version` in `server.json` and `package.json` and
`SERVER_VERSION` in `src/server.ts` (`test/version.test.ts` fails if they differ),
merge to `main`, deploy, then cut a GitHub Release `vX.Y.Z` — it publishes
automatically.

## Namespace note (one-time cleanup)

The canonical entry is `io.github.Meru-Fin-Tech/hellobooks-public`. An older
entry, `io.github.HelloBooksAIAgents/hellobooks-mcp` (v0.7.0), was published
under a different GitHub account. Both entries can point at the same `/mcp` URL,
so it does not block publishing. After the new entry is live, deprecate the old
one while signed in as `HelloBooksAIAgents`:

```bash
mcp-publisher status --status deprecated \
  --message "Superseded by io.github.Meru-Fin-Tech/hellobooks-public" \
  io.github.HelloBooksAIAgents/hellobooks-mcp 0.7.0
```

If nobody can sign in to that account, ask the registry maintainers in an
[issue](https://github.com/modelcontextprotocol/registry/issues).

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
