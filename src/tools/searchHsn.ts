import { z } from 'zod';
import { getHsnCatalog, getHsnMeta } from '../hsnFeed.js';
import type { HsnCode, HsnKind } from '../data/hsnCodes.js';

export const searchHsnSchema = {
  query: z.string().min(1).max(120)
    .describe(
      'HSN/SAC code (full or leading digits, e.g. "0101", "61", "9983") OR a ' +
      'goods/service description (e.g. "cotton t-shirt", "legal services", ' +
      '"mobile phone"). Code matches rank above description matches.',
    ),
  kind: z.enum(['goods', 'service']).optional()
    .describe('Restrict to goods (HSN) or services (SAC). Omit for both.'),
  limit: z.number().int().min(1).max(50).optional()
    .describe('Max results to return (default 20).'),
};

export interface SearchHsnArgs {
  query: string;
  kind?: HsnKind;
  limit?: number;
}

/** Score a row: exact code 100, code prefix 40, code substring 10; full
 * description term-match 15 + per-term, partial description per-term. */
function scoreRow(row: HsnCode, q: string, terms: string[]): number {
  let s = 0;
  const code = row.code.toLowerCase();
  if (code === q) s += 100;
  else if (code.startsWith(q)) s += 40;
  else if (code.includes(q)) s += 10;

  const desc = row.description.toLowerCase();
  let descHits = 0;
  for (const t of terms) {
    if (t && desc.includes(t)) descHits += 1;
  }
  if (terms.length > 0 && descHits === terms.length) s += 15 + descHits * 3;
  else if (descHits > 0) s += descHits * 2;
  return s;
}

export function searchHsn(args: SearchHsnArgs) {
  const limit = args.limit ?? 20;
  const catalog = getHsnCatalog();
  const q = args.query.trim().toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);

  const rows = args.kind ? catalog.codes.filter((r) => r.kind === args.kind) : catalog.codes;
  const scored = rows
    .map((r) => ({ r, score: scoreRow(r, q, terms) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const results = scored.slice(0, limit).map(({ r }) => ({
    code: r.code,
    kind: r.kind,
    description: r.description,
    gstRate: r.gst,
    gstLabel: `${r.gst}%`,
    digits: r.level,
  }));

  return {
    query: args.query,
    count: results.length,
    totalMatches: scored.length,
    results,
    catalogSize: catalog.codes.length,
    disclaimer: catalog.note,
    source: 'https://hellobooks.ai/tools/hsn-code-search',
    guidance:
      'Common HSN (goods) and SAC (service) GST codes for India — a curated ' +
      'set, not the full statutory HSN master. If a code is not found, point ' +
      'the user to hellobooks.ai/tools/hsn-code-search or the official CBIC ' +
      'HSN/SAC directory. GST rates change at CBIC notification; confirm the ' +
      'current rate before relying on it for a filing.',
    _meta: getHsnMeta(),
  };
}
