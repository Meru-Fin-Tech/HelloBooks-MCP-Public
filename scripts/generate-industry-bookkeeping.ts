/**
 * Generator for `src/data/industryBookkeeping.ts`.
 *
 * Emits the committed 103-industry snapshot that the `industry_bookkeeping_faq`
 * and `list_industries` tools serve. The snapshot is GENERATED, not hand-edited
 * (the catalog grew 101 → 103 since Aug 2026) — re-run this after the catalog
 * changes, then review the diff.
 *
 *   npm run generate:industry-bookkeeping
 *
 * Two sources, joined on the industry id:
 *   1. Structured fields (costing, inventory, rev-rec, specialized/mandatory
 *      accounts, KPIs, countries, name, sector) come from the LIVE Accounting-V3
 *      catalog — the same registry the product uses to provision a company's
 *      chart of accounts. This is what the drift check re-verifies.
 *   2. The seven FAQ section texts (+ the one-line shortAnswer) are the
 *      workbook generator's own output, carried in the parked docs deliverable
 *      (`industry-bookkeeping-faq/docs-integration/industry-bookkeeping.ts`).
 *      They are taken verbatim except for the corrections in
 *      `lib/industryProseFixes.ts` (revenue-recognition wording, Canada tax).
 *
 * Both sources live in sibling checkouts; set ACCOUNTING_V3_PATH and
 * INDUSTRY_FAQ_PATH to override the defaults.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { applyProseFixes } from './lib/industryProseFixes.js';
import { loadIndustryCatalog, type CatalogIndustry } from './lib/loadIndustryCatalog.js';

const FAQ_PATH =
  process.env.INDUSTRY_FAQ_PATH ?? 'D:/HelloBooks/industry-bookkeeping-faq';
const SLUG_MAP_PATH = `${FAQ_PATH}/docs-integration/industry-slug-map.json`;
const DOCS_TS_PATH = `${FAQ_PATH}/docs-integration/industry-bookkeeping.ts`;
const OUT_PATH = new URL('../src/data/industryBookkeeping.ts', import.meta.url);

/** docs-ts section heading → snapshot section key. */
const SECTION_KEYS: Record<string, string> = {
  'Chart of accounts': 'chartOfAccounts',
  'Revenue recognition': 'revenueRecognition',
  'Costing & inventory': 'costingAndInventory',
  'Tax & compliance': 'taxAndCompliance',
  'Reports & KPIs': 'reportsAndKpis',
  'Common mistakes': 'commonMistakes',
  'Getting started with HelloBooks': 'gettingStarted',
};
const SECTION_ORDER = [
  'chartOfAccounts',
  'revenueRecognition',
  'costingAndInventory',
  'taxAndCompliance',
  'reportsAndKpis',
  'commonMistakes',
  'gettingStarted',
] as const;

interface SlugMapEntry {
  industryCode: string;
  industry: string;
  sector: string;
  countries: string;
  slug: string;
}
interface GuideSection {
  heading: string;
  content: string;
}
interface Guide {
  slug: string;
  shortAnswer: string;
  sections: GuideSection[];
}

/** Pull the guide array out of the parked docs-ts module. */
function loadGuides(path: string): Map<string, Guide> {
  const ts = readFileSync(path, 'utf8');
  const marker = 'industryBookkeepingGuides: Guide[] = ';
  const a = ts.indexOf(marker);
  if (a < 0) throw new Error(`${path}: could not find industryBookkeepingGuides`);
  const arr = ts.slice(a + marker.length, ts.lastIndexOf('];') + 1);
  const guides = JSON.parse(arr) as Guide[];
  return new Map(guides.map((g) => [g.slug, g]));
}

type Sections = Record<(typeof SECTION_ORDER)[number], string>;

function sectionsFor(guide: Guide, id: string): Sections {
  const out: Record<string, string> = {};
  for (const s of guide.sections) {
    const key = SECTION_KEYS[s.heading];
    if (key) out[key] = s.content;
  }
  for (const key of SECTION_ORDER) {
    if (!out[key]) throw new Error(`${id}: missing section "${key}" in docs-ts guide`);
  }
  return Object.fromEntries(SECTION_ORDER.map((k) => [k, out[k]])) as Sections;
}

function main(): void {
  const { path: catalogPath, sectors, catalog } = loadIndustryCatalog();
  const slugMap = JSON.parse(readFileSync(SLUG_MAP_PATH, 'utf8')) as SlugMapEntry[];
  const slugByCode = new Map(slugMap.map((e) => [e.industryCode, e]));
  const guides = loadGuides(DOCS_TS_PATH);

  const records = catalog.map((ind: CatalogIndustry) => {
    const sm = slugByCode.get(ind.id);
    if (!sm) throw new Error(`${ind.id}: no slug-map entry`);
    const guide = guides.get(sm.slug);
    if (!guide) throw new Error(`${ind.id}: no docs-ts guide for slug ${sm.slug}`);
    const sections = sectionsFor(guide, ind.id);
    return applyProseFixes({
      id: ind.id,
      name: ind.name,
      sector: sectors[ind.sector] ?? ind.sector,
      costingMethod: ind.costingMethod,
      inventoryMode: ind.inventoryMode,
      revRecognition: ind.revRecognition,
      countries: ind.countries,
      specializedAccounts: ind.specializedAccounts.map((a) => a.Name),
      mandatoryAccounts: ind.specializedAccounts
        .filter((a) => a.IsMandatory)
        .map((a) => a.Name),
      kpis: ind.kpis,
      slug: sm.slug,
      shortAnswer: guide.shortAnswer,
      sections,
    });
  });

  const lastGenerated = new Date().toISOString().slice(0, 10);
  const source =
    'HelloBooks-Backend-Accounting-V3/seed_db/industryCatalog.js (structured fields) + ' +
    'industry-bookkeeping-faq workbook generator (section prose). DRAFT — pre-SME.';

  const file = renderModule(records, lastGenerated, source);
  writeFileSync(OUT_PATH, file, 'utf8');
  console.log(
    `generate-industry-bookkeeping: wrote ${records.length} industries to ` +
      `src/data/industryBookkeeping.ts (catalog: ${catalogPath}).`,
  );
}

function renderModule(
  records: unknown[],
  lastGenerated: string,
  source: string,
): string {
  const body = JSON.stringify(records, null, 2);
  return `/**
 * Industry bookkeeping snapshot — ${records.length} industries, one per Accounting-V3 catalog entry.
 *
 * AUTO-GENERATED by scripts/generate-industry-bookkeeping.ts — do NOT hand-edit.
 * Regenerate with \`npm run generate:industry-bookkeeping\` after the catalog
 * changes, then review the diff. Structured fields mirror the live Accounting-V3
 * industry catalog; the seven section texts are the workbook generator's output,
 * corrected by scripts/lib/industryProseFixes.ts.
 *
 * DRAFT: the section prose is machine-generated and pre-SME (see the YMYL
 * disclaimer on every tool response). A tax/SME pass gates publication.
 *
 * \`countries\` carries the RAW catalog tokens (ALL, or a mix of IN, US, UK, EU,
 * AU, NZ, SG, UAE, SA) rather than the 8-code CountryCode enum, so the drift
 * check can compare it faithfully against the catalog. The tools normalise
 * AE↔UAE and GB↔UK when a caller filters by an ISO country.
 */

export interface IndustryBookkeeping {
  id: string;
  name: string;
  sector: string;
  costingMethod: string;
  inventoryMode: string;
  revRecognition: string;
  countries: 'ALL' | string[];
  specializedAccounts: string[];
  mandatoryAccounts: string[];
  kpis: string[];
  slug: string;
  shortAnswer: string;
  sections: {
    chartOfAccounts: string;
    revenueRecognition: string;
    costingAndInventory: string;
    taxAndCompliance: string;
    reportsAndKpis: string;
    commonMistakes: string;
    gettingStarted: string;
  };
}

export const INDUSTRY_BOOKKEEPING_META = {
  lastGenerated: ${JSON.stringify(lastGenerated)},
  source: ${JSON.stringify(source)},
  count: ${records.length},
} as const;

export const INDUSTRY_BOOKKEEPING: IndustryBookkeeping[] = ${body};
`;
}

main();
