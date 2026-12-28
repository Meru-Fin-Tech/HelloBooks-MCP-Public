# @hellobooks/mcp

stdio connector for the HelloBooks public MCP server at [agents.hellobooks.ai](https://agents.hellobooks.ai). It lets AI agents look up HelloBooks plans, integrations, compliance deadlines, features and more. Read-only, free, no authentication, no dependencies.

It serves product information only. It cannot see any company's books.

> Not on npm yet. Until it is published, use the direct HTTP setup below.

## Quick start

### Claude Code (recommended)

```bash
claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp
```

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hellobooks": {
      "command": "npx",
      "args": ["-y", "@hellobooks/mcp"]
    }
  }
}
```

### Cursor / Windsurf / Cline

```json
{
  "mcpServers": {
    "hellobooks": {
      "url": "https://agents.hellobooks.ai/mcp",
      "transport": "streamable-http"
    }
  }
}
```

## How it works

**Direct HTTP** (Claude Code, Cursor, Windsurf, VS Code, LangChain):
Point your MCP client at `https://agents.hellobooks.ai/mcp` — no proxy needed.

**stdio proxy** (Claude Desktop, clients that need stdio):
`npx -y @hellobooks/mcp` starts a small stdio-to-HTTP bridge. `--setup` prints ready-made config for each client. Set `HELLOBOOKS_MCP_URL` to use another endpoint.

## Links

- [agents.hellobooks.ai](https://agents.hellobooks.ai) — Public MCP server
- [developer.hellobooks.ai](https://developer.hellobooks.ai) — Developer Portal
- [hellobooks.ai](https://hellobooks.ai) — Product site
- [GitHub](https://github.com/Meru-Fin-Tech/HelloBooks-MCP-Public) — Source

## License

MIT
