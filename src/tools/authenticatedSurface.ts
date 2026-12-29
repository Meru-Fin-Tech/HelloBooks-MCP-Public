/**
 * MCP tool: describe what sits behind HelloBooks sign-in (MCP + REST API).
 * Descriptive only; it never calls the authenticated services.
 */
import { z } from 'zod';
import {
  MCP_TOOL_DOMAINS,
  MCP_TOOL_TOTAL,
  MCP_DOMAIN_COUNT,
  API_CATEGORIES,
  API_RESOURCES,
  API_RESOURCE_COUNT,
  API_OPERATION_COUNT,
  OAUTH_SCOPES,
  AUTHENTICATED_SURFACE_META,
} from '../data/authenticatedSurface.js';

const SURFACES = ['mcp', 'api', 'both'] as const;

export const authenticatedSurfaceSchema = {
  surface: z.enum(SURFACES).optional()
    .describe('"mcp" for the authenticated MCP tools, "api" for the REST API, "both" for each. Defaults to the side your filter applies to, otherwise "both".'),
  domain: z.string().max(60).optional()
    .describe('One MCP tool domain by key or label, e.g. "invoices", "banking". Applies to the MCP side only.'),
  category: z.enum(API_CATEGORIES).optional()
    .describe('One REST API category. Applies to the API side only.'),
  query: z.string().trim().min(2).max(120).optional()
    .describe('Words to find in tool, domain and API resource names, e.g. "credit note" or "bank transactions". Every word must match.'),
};

export type AuthenticatedSurfaceArgs = z.infer<z.ZodObject<typeof authenticatedSurfaceSchema>>;

/** "salesCreditNote", "sales_credit_notes" and "Sales Credit Notes" all become "sales credit note". */
function normalise(text: string): string {
  return text
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))
    .join(' ');
}

/** Each query word must start a word of the text, so "bill" does not match "receivable". */
function matcher(query: string | undefined): (text: string) => boolean {
  const words = normalise(query ?? '').split(' ').filter(Boolean);
  if (query !== undefined && words.length === 0) return () => false;
  return (text) => {
    const haystack = ` ${normalise(text)}`;
    return words.every((word) => haystack.includes(` ${word}`));
  };
}

export function authenticatedSurface(args: AuthenticatedSurfaceArgs = {}) {
  const { domain, category, query } = args;
  const surface = args.surface ?? (domain && !category ? 'mcp' : category && !domain ? 'api' : 'both');
  const filtered = Boolean(domain || category || query);
  const detailed = filtered || surface !== 'both';
  const matches = matcher(query);
  const result: Record<string, unknown> = { surface, meta: AUTHENTICATED_SURFACE_META };

  if (surface !== 'api') {
    const wanted = domain && normalise(domain);
    const domains = MCP_TOOL_DOMAINS.filter((d) =>
      (!domain || normalise(d.key) === wanted || normalise(d.label) === wanted) &&
      (matches(`${d.key} ${d.label} ${d.summary}`) || d.tools.some(matches)));
    result.mcp = {
      totalTools: MCP_TOOL_TOTAL,
      totalDomains: MCP_DOMAIN_COUNT,
      matchedDomains: domains.length,
      domains: domains.map(({ key, label, summary, tools }) => ({
        key, label, summary, toolCount: tools.length, ...(detailed ? { tools } : {}),
      })),
      ...(domain && !domains.length ? { availableDomains: MCP_TOOL_DOMAINS.map((d) => d.key) } : {}),
    };
  }

  if (surface !== 'mcp') {
    const resources = API_RESOURCES.filter((r) =>
      (!category || r.category === category) && matches(`${r.name} ${r.category}`));
    const used = new Set(resources.flatMap((r) => r.scopes));
    result.api = {
      totalResources: API_RESOURCE_COUNT,
      totalOperations: API_OPERATION_COUNT,
      matchedResources: resources.length,
      scopes: filtered ? OAUTH_SCOPES.filter((s) => used.has(s.scope)) : OAUTH_SCOPES,
      ...(detailed
        ? { resources }
        : {
            categories: API_CATEGORIES.map((name) => ({
              name,
              resources: API_RESOURCES.filter((r) => r.category === name).map((r) => r.name),
            })),
          }),
    };
  }

  if (!detailed) {
    result.next = 'Pass query, domain or category for tool names, operations and scopes.';
  }
  return result;
}
