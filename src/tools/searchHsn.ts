import { z } from 'zod';
import { getHsnCatalog, getHsnMeta } from '../hsnFeed.js';
import { gstLabel } from '../data/hsnCodes.js';
import type { HsnCode, HsnKind } from '../data/hsnCodes.js';
import { matchesWord, queryTerms, toWords } from '../lib/searchTerms.js';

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

type MatchType = 'code' | 'replaced-code' | 'parent-code' | 'description' | 'partial';

/** Words people wrap around a lookup ("GST rate on biscuits"). */
const LOOKUP_WORDS = new Set(['hsn', 'sac', 'code', 'gst', 'rate', 'tax', 'number', 'india', 'percentage', 'slab']);

/** The code in a query, if it is a code lookup: "0101.21", "6109 10 00", "HSN 8517". */
function codeInQuery(query: string): string | null {
  const bare = query.toLowerCase().replaceAll(/\b(hsn|sac|codes?|gst|rates?|for|of|the|what|is|chapter|heading)\b/g, ' ');
  if (!/^[\d\s.?:-]+$/.test(bare)) return null;
  const digits = bare.replaceAll(/\D/g, '');
  return digits.length >= 2 && digits.length <= 8 ? digits : null;
}

function matchCode(row: HsnCode, code: string): { type: MatchType; score: number } | null {
  if (row.code === code) return { type: 'code', score: 100 };
  if (row.formerCode && code.startsWith(row.formerCode)) return { type: 'replaced-code', score: 90 };
  if (row.code.startsWith(code)) return { type: 'code', score: 50 };
  // The set holds mostly 4-digit headings: an 8-digit code resolves to its parent.
  if (row.code.length >= 4 && code.startsWith(row.code)) return { type: 'parent-code', score: row.code.length };
  return null;
}

function matchDescription(row: HsnCode, terms: string[]): { type: MatchType; score: number } | null {
  const description = toWords(row.description);
  const own = new Set(description);
  const extra = new Set(toWords(row.keywords ?? ''));
  let hits = 0;
  let score = 0;
  for (const t of terms) {
    if (own.has(t)) score += 4;
    else if (matchesWord(own, t) || matchesWord(extra, t)) score += 3;
    else continue;
    hits += 1;
    if (description[0] === t) score += 2; // "Tea, whether or not flavoured" is about tea
  }
  if (hits === 0) return null;
  return { type: hits === terms.length ? 'description' : 'partial', score };
}

export function searchHsn(args: SearchHsnArgs) {
  const limit = args.limit ?? 20;
  const catalog = getHsnCatalog();
  const code = codeInQuery(args.query);
  const terms = queryTerms(args.query, LOOKUP_WORDS);

  const rows = args.kind ? catalog.codes.filter((r) => r.kind === args.kind) : catalog.codes;
  let scored = rows
    .flatMap((r) => {
      const m = code ? matchCode(r, code) : matchDescription(r, terms);
      return m ? [{ r, ...m }] : [];
    })
    .sort((a, b) => b.score - a.score);
  // Partial matches are noise once something matches every word.
  if (scored.some((x) => x.type === 'description')) scored = scored.filter((x) => x.type === 'description');

  const results = scored.slice(0, limit).map(({ r, type }) => ({
    code: r.code,
    kind: r.kind,
    description: r.description,
    gstRate: r.gst,
    gstLabel: gstLabel(r),
    ...(r.rateNote ? { rateNote: r.rateNote } : {}),
    digits: r.level,
    matchType: type,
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
      'HSN/SAC directory. Pass on any `rateNote`: the heading has more than ' +
      'one rate. `matchType: "parent-code"` is the heading above the code ' +
      'asked for, and "partial" matched only some of the words, so do not ' +
      'present either as an exact answer. GST rates change at CBIC notification; confirm the ' +
      'current rate before relying on it for a filing.',
    _meta: getHsnMeta(),
  };
}
