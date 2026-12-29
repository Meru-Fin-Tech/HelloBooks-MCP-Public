/**
 * Shared loader for the Accounting-V3 industry catalog
 * (`HelloBooks-Backend-Accounting-V3/seed_db/industryCatalog.js`).
 *
 * That file is the product's source of truth for the 103-industry CoA composer.
 * We cannot `require()` it from this repo — its top of file pulls in Prisma and
 * repository modules that only exist inside the backend. But the pieces we need
 * (the `SECTORS` map and the `CATALOG` array, built from the pure `ind()` /
 * `acc()` literal helpers) are self-contained: they reference nothing outside
 * the slice. So we read the file text, cut the slice from `const SECTORS` to the
 * line that closes the `CATALOG` array, and evaluate just that in an isolated
 * function scope.
 *
 * Used by:
 *  - `scripts/generate-industry-bookkeeping.ts` — to emit the committed snapshot.
 *  - `scripts/check-industry-drift.ts` — to compare the snapshot against the
 *    live catalog on the quarterly cadence.
 *
 * Both are offline build/ops tools, not part of the server runtime — the server
 * only ever reads the committed `src/data/industryBookkeeping.ts` snapshot.
 */

import { readFileSync } from 'node:fs';

export interface CatalogAccount {
  Name: string;
  Code: string;
  Classification: string;
  AccountType: string;
  Description: string;
  IsMandatory: boolean;
  SystemRole: string | null;
  CashFlowCategory: string | null;
}

export interface CatalogIndustry {
  id: string;
  name: string;
  /** Sector *code* (key into SECTORS), e.g. 'RETAIL_ECOM'. */
  sector: string;
  specializedAccounts: CatalogAccount[];
  costingMethod: string;
  inventoryMode: string;
  revRecognition: string;
  commonEntityTypes: string[];
  /** 'ALL' or raw catalog country tokens (IN, US, UK, EU, AU, NZ, SG, UAE, SA). */
  countries: 'ALL' | string[];
  kpis: string[];
}

export interface LoadedCatalog {
  /** Sector code → human sector name. */
  sectors: Record<string, string>;
  catalog: CatalogIndustry[];
}

/**
 * Candidate paths for the Accounting-V3 catalog, in priority order. The env var
 * wins; then the known workstation checkout; then a sibling checkout next to
 * this repo (the usual cross-repo layout).
 */
export function catalogCandidatePaths(): string[] {
  const out: string[] = [];
  if (process.env.ACCOUNTING_V3_CATALOG) out.push(process.env.ACCOUNTING_V3_CATALOG);
  const rel = 'seed_db/industryCatalog.js';
  if (process.env.ACCOUNTING_V3_PATH) out.push(`${process.env.ACCOUNTING_V3_PATH}/${rel}`);
  out.push(`D:/HelloBooks/HelloBooks-Backend-Accounting-V3/${rel}`);
  out.push(`../HelloBooks-Backend-Accounting-V3/${rel}`);
  out.push(`../../HelloBooks-Backend-Accounting-V3/${rel}`);
  return out;
}

/** Load and evaluate the SECTORS + CATALOG slice from a catalog.js source string. */
export function parseIndustryCatalog(source: string): LoadedCatalog {
  const start = source.indexOf('const SECTORS = {');
  const catalogStart = source.indexOf('const CATALOG = [');
  if (start < 0 || catalogStart < 0) {
    throw new Error('industryCatalog.js: could not locate SECTORS / CATALOG markers');
  }
  // The CATALOG array closes with a `];` at the start of a line (column 0);
  // every nested array/object closes indented, so the first `\n];` after the
  // CATALOG opener is the array terminator.
  const end = source.indexOf('\n];', catalogStart);
  if (end < 0) throw new Error('industryCatalog.js: could not locate CATALOG terminator');

  const slice = source.slice(start, end + 3); // include the closing "\n];"
  // The slice defines SECTORS, the `ind`/`acc` literal helpers, and CATALOG, and
  // references nothing else. Evaluate it in an isolated function scope.
  const body = `${slice}\n;return { sectors: SECTORS, catalog: CATALOG };`;
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const evaluate = new Function(body) as () => LoadedCatalog;
  const loaded = evaluate();
  if (!Array.isArray(loaded.catalog) || loaded.catalog.length === 0) {
    throw new Error('industryCatalog.js: CATALOG evaluated to an empty array');
  }
  return loaded;
}

/** Read the catalog from the first candidate path that exists. */
export function loadIndustryCatalog(explicitPath?: string): { path: string } & LoadedCatalog {
  const candidates = explicitPath ? [explicitPath] : catalogCandidatePaths();
  const errors: string[] = [];
  for (const path of candidates) {
    let source: string;
    try {
      source = readFileSync(path, 'utf8');
    } catch {
      errors.push(`  - not found: ${path}`);
      continue;
    }
    return { path, ...parseIndustryCatalog(source) };
  }
  throw new Error(
    `Could not find the Accounting-V3 industry catalog. Set ACCOUNTING_V3_PATH ` +
      `(or ACCOUNTING_V3_CATALOG) to the checkout. Tried:\n${errors.join('\n')}`,
  );
}
