/**
 * HSN / SAC code catalog — common India GST codes.
 *
 * Baked snapshot of hellobooks.ai/data/hsn.json — the dataset behind the public
 * HSN code search tool at hellobooks.ai/tools/hsn-code-search. It is a CURATED
 * set of common goods (HSN) and services (SAC) codes with their GST rate, NOT
 * the full statutory HSN master. The dataset's own scope note travels in
 * `HsnCatalog.note`; surface it to callers so they never read a miss as "no
 * such code". The live overlay (../hsnFeed.ts) refreshes this from the site.
 *
 * Public-only reference data: code, description, GST rate. No customer data.
 */
import BAKED from './hsnCodes.json' with { type: 'json' };
import { EXTRA_SERVICES, HSN_RATE_NOTES } from './hsnRateNotes.js';

export type HsnKind = 'goods' | 'service';

export interface HsnCode {
  /** The HSN (goods) or SAC (service) code. */
  code: string;
  /** Plain-language description of the goods/service. */
  description: string;
  /** Main GST rate as a percentage (GST 2.0: 0 / 5 / 18 / 40, plus 3 etc.). null = outside GST. */
  gst: number | null;
  /** Split rates or scope limits for this code. See hsnRateNotes.ts. */
  rateNote?: string;
  /** Extra search words. Never returned to callers. */
  keywords?: string;
  /** The retired code this row was listed under upstream, so a lookup by it still resolves. */
  formerCode?: string;
  /** Number of digits in the code. */
  level: number;
  kind: HsnKind;
}

export interface HsnCatalog {
  version: string;
  /** The dataset's own scope disclaimer — a curated common-codes set. */
  note: string;
  codes: HsnCode[];
}

interface RawRow {
  code: string;
  level: number;
  description: string;
  gst: number;
}
export interface RawHsn {
  version: string;
  note: string;
  items: RawRow[];
  sac: RawRow[];
}

function isRow(r: unknown): r is RawRow {
  const row = r as Partial<RawRow> | null;
  return typeof row?.code === 'string' && /^\d{2,8}$/.test(row.code)
    && typeof row.description === 'string' && row.description.length > 0
    && typeof row.gst === 'number' && Number.isFinite(row.gst);
}

/** "18%", or "Outside GST" for goods such as petrol and liquor that carry no GST rate. */
export function gstLabel(row: Pick<HsnCode, 'gst'>): string {
  return row.gst === null ? 'Outside GST' : `${row.gst}%`;
}

/** Tag a feed row and apply our corrections (see hsnRateNotes.ts). */
function toCode(r: RawRow, kind: HsnKind): HsnCode {
  const fix = HSN_RATE_NOTES[r.code];
  const code = fix?.replaceCode?.code ?? r.code;
  return {
    code,
    description: fix?.replaceCode?.description ?? r.description,
    gst: fix?.correct && r.gst === fix.correct.from ? fix.correct.to : r.gst,
    level: code.length,
    kind,
    ...(fix?.replaceCode ? { formerCode: r.code } : {}),
    ...(fix?.note ? { rateNote: fix.note } : {}),
    ...(fix?.keywords ? { keywords: fix.keywords } : {}),
  };
}

/** Flatten the raw {items, sac} shape into one tagged, searchable list. Malformed rows are dropped. */
export function hsnToCatalog(raw: RawHsn): HsnCatalog {
  const goods = raw.items.filter(isRow).map((r) => toCode(r, 'goods'));
  const sac = raw.sac.filter(isRow);
  const extra = EXTRA_SERVICES.filter((e) => !sac.some((r) => r.code === e.code));
  const services = [...sac, ...extra].map((r) => toCode(r, 'service'));
  return { version: raw.version, note: raw.note, codes: [...goods, ...services] };
}

export const HSN_CATALOG: HsnCatalog = hsnToCatalog(BAKED as RawHsn);
