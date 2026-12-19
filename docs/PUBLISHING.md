# Publishing to the MCP registry & directories

This server is listed on the **official MCP registry**
(`registry.modelcontextprotocol.io`). Most third-party directories
(Glama, mcp.so, PulseMCP, mcpservers.org) mirror that registry, so keeping the
official entry fresh is what keeps the ecosystem fresh.

## How the official entry is published

Publishing is automated by `.github/workflows/publish-mcp-registry.yml`:

- **Trigger:** a published GitHub Release, or a manual **Run workflow**
  (`workflow_dispatch`).
- **Auth:** keyless **GitHub OIDC** (`id-token: write`). No secret or token is
  stored. The workflow's OIDC identity proves membership of the `Meru-Fin-Tech`
  org, which owns the `io.github.meru-fin-tech/*` namespace in `server.json`.
- **What runs:** installs the pinned `mcp-publisher`, validates `server.json`,
  logs in via OIDC, and `publish --skip-existing` (so re-running the same
  version is a no-op, not a failure).

### To publish right now (no release needed)

GitHub → **Actions** → *Publish to MCP Registry* → **Run workflow** on `main`.

Or from a machine with the GitHub CLI and org access:

```bash
gh workflow run "Publish to MCP Registry" \
  --repo Meru-Fin-Tech/HelloBooks-MCP-Public --ref main
```

### For a routine release

Bump `version` in **both** `server.json` and `package.json`, merge to `main`,
then cut a GitHub Release tagged `vX.Y.Z`. The workflow publishes automatically.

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
| PulseMCP | Crawls + mirrors registry | Self-refreshes; update request form if stale |
| mcpservers.org | PR to their list repo | One-time PR if not present |

Verify the live entry after publishing:

```bash
curl -s "https://registry.modelcontextprotocol.io/v0/servers?search=hellobooks" | jq
```
