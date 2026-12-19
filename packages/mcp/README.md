# @hellobooks/mcp

> Talk to your books. Get your accounting done.

One-line MCP connector for [HelloBooks](https://hellobooks.ai) — connects AI agents to the HelloBooks public knowledge base at [agents.hellobooks.ai](https://agents.hellobooks.ai).

**50+ tools** covering pricing, integrations, compliance, features, competitor positioning, and more. Free. No authentication required.

**SOC 2 Type II certified.**

## Quick start

### Claude Code (recommended)

```bash
claude mcp add --transport http hellobooks https://agents.hellobooks.ai/mcp
```

### Claude Desktop

```bash
npx @hellobooks/mcp --setup
```

Or add directly to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "hellobooks": {
      "command": "npx",
      "args": ["@hellobooks/mcp"]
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

## What you get

| Category | Tools | Examples |
|---|---|---|
| **Pricing** | 8 | Plans, cost estimates, credit packs, migration checklist |
| **Integrations** | 3 | Bank feeds, payment gateways, app connectors |
| **Compliance** | 5 | GST, VAT, BAS, 1099, statutory deadlines |
| **Features** | 4 | Full feature catalog, AI capabilities |
| **Content** | 10+ | Articles, videos, competitor comparisons |
| **Analysis** | 10+ | Trial balance, P&L, journal cleanup |

## How it works

**Direct HTTP** (Claude Code, Cursor, Windsurf, VS Code, LangChain):
Point your MCP client at `https://agents.hellobooks.ai/mcp` — no proxy needed.

**stdio proxy** (Claude Desktop, clients that need stdio):
`npx @hellobooks/mcp` starts a lightweight stdio-to-HTTP bridge. Zero config, zero dependencies.

## 2,000+ businesses trust HelloBooks

Since launching in August 2026, HelloBooks serves businesses across 8 countries with:
- **11,000+ bank connections** via Plaid & Open Banking
- **95%+ AI auto-categorization** accuracy
- **Automated month-end close** on autopilot

## Links

- [agents.hellobooks.ai](https://agents.hellobooks.ai) — Public MCP server
- [developer.hellobooks.ai](https://developer.hellobooks.ai) — Developer Portal
- [hellobooks.ai](https://hellobooks.ai) — Product site
- [GitHub](https://github.com/Meru-Fin-Tech/HelloBooks-MCP-Public) — Source

## License

MIT
