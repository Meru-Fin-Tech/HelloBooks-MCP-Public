/**
 * MCP tool: describe the authenticated HelloBooks surface (MCP + REST API).
 *
 * Returns a structured overview of what integrations can build against the
 * authenticated endpoints — tool domains, API resources, OAuth scopes — without
 * exposing any secrets or customer data.
 */

import { z } from 'zod';
import {
  MCP_TOOL_DOMAINS,
  MCP_TOOL_TOTAL,
  MCP_DOMAIN_COUNT,
  API_RESOURCES,
  API_RESOURCE_COUNT,
  API_OPERATION_COUNT,
  OAUTH_SCOPES,
  AUTHENTICATED_SURFACE_META,
} from '../data/authenticatedSurface.js';
import type { McpToolDomain, ApiResource } from '../data/authenticatedSurface.js';

const SURFACE_VALUES = ['mcp', 'api', 'both'] as const;
type Surface = (typeof SURFACE_VALUES)[number];

const CATEGORY_VALUES = [
  'Accounting', 'Reports', 'Sales', 'Purchases', 'Contacts',
  'Banking', 'Payments', 'Inventory', 'Fixed Assets', 'Settings',
  'Recurring', 'Webhooks',
] as const;

export const authenticatedSurfaceSchema = {
  surface: z.enum(SURFACE_VALUES)
    .optional()
    .describe('Which surface to describe: "mcp" for the AI chatbot tools, "api" for the REST API, "both" for everything. Default "both".'),
  domain: z.string().max(60).optional()
    .describe('Filter MCP tools to one domain key (e.g. "invoices", "banking", "customers").'),
  category: z.enum(CATEGORY_VALUES as unknown as [string, ...string[]])
    .optional()
    .describe('Filter API resources to one category.'),
  query: z.string().min(2).max(120).optional()
    .describe('Substring search across tool names, domain labels, and resource names.'),
};

export interface AuthenticatedSurfaceArgs {
  surface?: Surface;
  domain?: string;
  category?: string;
  query?: string;
}

function matchesDomainQuery(d: McpToolDomain, q: string): boolean {
  const needle = q.toLowerCase();
  return (
    d.key.includes(needle) ||
    d.label.toLowerCase().includes(needle) ||
    d.summary.toLowerCase().includes(needle) ||
    d.tools.some((t) => t.toLowerCase().includes(needle))
  );
}

function matchesResourceQuery(r: ApiResource, q: string): boolean {
  const needle = q.toLowerCase();
  return (
    r.name.toLowerCase().includes(needle) ||
    r.category.toLowerCase().includes(needle)
  );
}

export function authenticatedSurface(args: AuthenticatedSurfaceArgs) {
  const surface: Surface = args.surface ?? 'both';
  const includeMcp = surface === 'mcp' || surface === 'both';
  const includeApi = surface === 'api' || surface === 'both';

  const result: Record<string, unknown> = {
    meta: AUTHENTICATED_SURFACE_META,
  };

  if (includeMcp) {
    let domains = MCP_TOOL_DOMAINS;
    if (args.domain) {
      domains = domains.filter((d) => d.key === args.domain);
    }
    if (args.query) {
      domains = domains.filter((d) => matchesDomainQuery(d, args.query!));
    }
    result.mcp = {
      totalTools: MCP_TOOL_TOTAL,
      totalDomains: MCP_DOMAIN_COUNT,
      endpoint: AUTHENTICATED_SURFACE_META.mcpEndpoint,
      domains: domains.map((d) => ({
        key: d.key,
        label: d.label,
        summary: d.summary,
        toolCount: d.toolCount,
        tools: d.tools,
        patterns: d.patterns,
      })),
      matchedDomains: domains.length,
    };
  }

  if (includeApi) {
    let resources = API_RESOURCES;
    if (args.category) {
      resources = resources.filter((r) => r.category === args.category);
    }
    if (args.query) {
      resources = resources.filter((r) => matchesResourceQuery(r, args.query!));
    }
    result.api = {
      totalResources: API_RESOURCE_COUNT,
      totalOperations: API_OPERATION_COUNT,
      basePattern: AUTHENTICATED_SURFACE_META.apiBasePattern,
      authMethod: AUTHENTICATED_SURFACE_META.authMethod,
      scopes: OAUTH_SCOPES,
      resources: resources.map((r) => ({
        name: r.name,
        operations: r.operations,
        scope: r.scope,
        category: r.category,
      })),
      matchedResources: resources.length,
    };
  }

  return result;
}
