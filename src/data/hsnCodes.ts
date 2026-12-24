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

export type HsnKind = 'goods' | 'service';

export interface HsnCode {
  /** The HSN (goods) or SAC (service) code. */
  code: string;
  /** Plain-language description of the goods/service. */
  description: string;
  /** GST rate as a percentage (0, 5, 12, 18, 28). */
  gst: number;
  /** Number of digits in the code (HSN 2/4/6/8; SAC 6). */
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

/** Flatten the raw {items, sac} shape into one tagged, searchable list. */
export function hsnToCatalog(raw: RawHsn): HsnCatalog {
  const goods: HsnCode[] = raw.items.map((r) => ({ ...r, kind: 'goods' }));
  const services: HsnCode[] = raw.sac.map((r) => ({ ...r, kind: 'service' }));
  return { version: raw.version, note: raw.note, codes: [...goods, ...services] };
}

export const HSN_CATALOG: HsnCatalog = hsnToCatalog(BAKED as RawHsn);
