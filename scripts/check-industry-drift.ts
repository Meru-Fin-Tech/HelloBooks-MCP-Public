/**
 * Drift check for src/data/industryBookkeeping.ts (sibling of
 * check-deadline-drift.ts).
 *
 * The industry snapshot is a GENERATED copy of the Accounting-V3 catalog
 * (`seed_db/industryCatalog.js`). The catalog is the live source of truth and it
 * moves (101 → 103 since Aug 2026). This script loads the live catalog and
 * compares the snapshot's structured fields — ids, name, sector, costing method,
 * inventory mode, revenue recognition, countries, specialized + mandatory
 * accounts, KPIs — against it, writing `industry-drift-report.md` and exiting
 * non-zero on any difference so the quarterly Jenkins job surfaces it.
 *
 * It does NOT check the section prose — that is the workbook's output, reviewed
 * by an SME, not mechanically derivable from the catalog. When this reports
 * drift, REGENERATE with `npm run generate:industry-bookkeeping` (which re-reads
 * both sources) and review the diff; do not hand-patch the snapshot.
 *
 * Requires the Accounting-V3 checkout — set ACCOUNTING_V3_PATH (or
 * ACCOUNTING_V3_CATALOG). Offline otherwise; not part of the PR build.
 */

import { writeFileSync } from 'node:fs';
import {
  INDUSTRY_BOOKKEEPING,
  type IndustryBookkeeping,
} from '../src/data/industryBookkeeping.js';
import {
  loadIndustryCatalog,
  type CatalogIndustry,
  type LoadedCatalog,
} from './lib/loadIndustryCatalog.js';

export interface DriftFinding {
  id: string;
  field: string;
  detail: string;
}

function sortedJoin(xs: string[]): string {
  return [...xs].sort((a, b) => a.localeCompare(b)).join(' | ');
}

function countriesToString(c: 'ALL' | string[]): string {
  return c === 'ALL' ? 'ALL' : sortedJoin(c);
}

/** Project a live catalog entry onto the snapshot's structured shape. */
export function projectCatalogEntry(
  ind: CatalogIndustry,
  sectors: Record<string, string>,
): Omit<IndustryBookkeeping, 'slug' | 'shortAnswer' | 'sections'> {
  return {
    id: ind.id,
    name: ind.name,
    sector: sectors[ind.sector] ?? ind.sector,
    costingMethod: ind.costingMethod,
    inventoryMode: ind.inventoryMode,
    revRecognition: ind.revRecognition,
    countries: ind.countries,
    specializedAccounts: ind.specializedAccounts.map((a) => a.Name),
    mandatoryAccounts: ind.specializedAccounts.filter((a) => a.IsMandatory).map((a) => a.Name),
    kpis: ind.kpis,
  };
}

/** Compare the committed snapshot against the live catalog. Pure + testable. */
export function diffIndustryCatalog(
  snapshot: IndustryBookkeeping[],
  live: LoadedCatalog,
): DriftFinding[] {
  const findings: DriftFinding[] = [];
  const snapById = new Map(snapshot.map((b) => [b.id, b]));
  const liveById = new Map(live.catalog.map((b) => [b.id, b]));

  for (const [id] of liveById) {
    if (!snapById.has(id)) {
      findings.push({ id, field: 'presence', detail: 'in live catalog but missing from snapshot' });
    }
  }
  for (const [id] of snapById) {
    if (!liveById.has(id)) {
      findings.push({ id, field: 'presence', detail: 'in snapshot but no longer in live catalog' });
    }
  }

  for (const [id, liveInd] of liveById) {
    const snap = snapById.get(id);
    if (!snap) continue;
    const proj = projectCatalogEntry(liveInd, live.sectors);
    const scalar: (keyof typeof proj)[] = [
      'name',
      'sector',
      'costingMethod',
      'inventoryMode',
      'revRecognition',
    ];
    for (const f of scalar) {
      if (snap[f] !== proj[f]) {
        findings.push({ id, field: f, detail: `snapshot="${snap[f]}" live="${proj[f]}"` });
      }
    }
    if (countriesToString(snap.countries) !== countriesToString(proj.countries)) {
      findings.push({
        id,
        field: 'countries',
        detail: `snapshot=[${countriesToString(snap.countries)}] live=[${countriesToString(proj.countries)}]`,
      });
    }
    const listFields: ['specializedAccounts' | 'mandatoryAccounts' | 'kpis', string][] = [
      ['specializedAccounts', 'specialized accounts'],
      ['mandatoryAccounts', 'mandatory accounts'],
      ['kpis', 'KPIs'],
    ];
    for (const [f, label] of listFields) {
      if (sortedJoin(snap[f]) !== sortedJoin(proj[f])) {
        findings.push({
          id,
          field: f,
          detail: `${label} differ — snapshot=[${sortedJoin(snap[f])}] live=[${sortedJoin(proj[f])}]`,
        });
      }
    }
  }

  return findings.sort((a, b) => a.id.localeCompare(b.id) || a.field.localeCompare(b.field));
}

function formatReport(findings: DriftFinding[], total: number, runDate: string, catalogPath: string): string {
  const lines: string[] = [
    `# Industry catalog drift report — ${runDate}`,
    '',
    `Compared ${total} snapshot industries against the live Accounting-V3 catalog`,
    `(${catalogPath}). **${findings.length}** difference(s) found.`,
    '',
    '**Do not** hand-patch `src/data/industryBookkeeping.ts`. If this is a real catalog change, regenerate with `npm run generate:industry-bookkeeping` and review the diff (the section prose stays SME-gated).',
    '',
  ];
  if (findings.length === 0) {
    lines.push('## Result', '', 'Snapshot matches the live catalog. No action required.', '');
  } else {
    lines.push('## Differences', '');
    for (const f of findings) lines.push(`- **${f.id}** · \`${f.field}\` — ${f.detail}`);
    lines.push('');
  }
  lines.push('---', '', 'Generated by `scripts/check-industry-drift.ts` (`npm run check:industry-drift`).');
  return lines.join('\n');
}

async function main(): Promise<void> {
  const runDate = new Date().toISOString().slice(0, 10);
  const loaded = loadIndustryCatalog();
  const findings = diffIndustryCatalog(INDUSTRY_BOOKKEEPING, loaded);
  const report = formatReport(findings, INDUSTRY_BOOKKEEPING.length, runDate, loaded.path);
  writeFileSync('industry-drift-report.md', report, 'utf8');

  if (findings.length === 0) {
    console.log(`industry drift check OK (${INDUSTRY_BOOKKEEPING.length} industries).`);
    process.exit(0);
  }
  console.error(
    `industry drift check FAILED: ${findings.length} difference(s). See industry-drift-report.md.`,
  );
  for (const f of findings) console.error(`  - ${f.id} [${f.field}]: ${f.detail}`);
  process.exit(1);
}

// Only run when invoked directly; the pure diff helpers are exported for tests.
const invokedDirectly =
  import.meta.url === `file://${process.argv[1]}` ||
  import.meta.url.endsWith(process.argv[1] ?? '') ||
  process.argv[1]?.endsWith('check-industry-drift.ts');

if (invokedDirectly) {
  try {
    await main();
  } catch (err) {
    console.error('industry drift check crashed:', err);
    process.exit(2);
  }
}
