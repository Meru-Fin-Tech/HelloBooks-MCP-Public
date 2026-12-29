/**
 * Unit tests for the pure diff in scripts/check-industry-drift.ts — exercised
 * against an in-memory catalog so they need no Accounting-V3 checkout. The
 * drift script's main() (which reads the live catalog) runs only on the
 * quarterly cadence; here we prove the comparison logic itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { diffIndustryCatalog } from '../scripts/check-industry-drift.js';
import type { LoadedCatalog, CatalogAccount } from '../scripts/lib/loadIndustryCatalog.js';
import { INDUSTRY_BOOKKEEPING } from '../src/data/industryBookkeeping.js';

function acc(Name: string, mandatory = false): CatalogAccount {
  return {
    Name,
    Code: '0000',
    Classification: 'Expense',
    AccountType: 'Expense',
    Description: '',
    IsMandatory: mandatory,
    SystemRole: null,
    CashFlowCategory: null,
  };
}

/** Rebuild a LoadedCatalog that exactly reproduces the committed snapshot. */
function catalogFromSnapshot(): LoadedCatalog {
  // One synthetic sector code per distinct sector name.
  const sectorNames = [...new Set(INDUSTRY_BOOKKEEPING.map((b) => b.sector))];
  const codeByName = new Map(sectorNames.map((n, i) => [n, `S${i}`]));
  const sectors: Record<string, string> = Object.fromEntries(
    [...codeByName].map(([name, code]) => [code, name]),
  );
  const catalog = INDUSTRY_BOOKKEEPING.map((b) => {
    const mandatory = new Set(b.mandatoryAccounts);
    return {
      id: b.id,
      name: b.name,
      sector: codeByName.get(b.sector)!,
      specializedAccounts: b.specializedAccounts.map((n) => acc(n, mandatory.has(n))),
      costingMethod: b.costingMethod,
      inventoryMode: b.inventoryMode,
      revRecognition: b.revRecognition,
      commonEntityTypes: ['SP'],
      countries: b.countries,
      kpis: b.kpis,
    };
  });
  return { sectors, catalog };
}

test('snapshot matches a catalog projected from itself (no drift)', () => {
  const findings = diffIndustryCatalog(INDUSTRY_BOOKKEEPING, catalogFromSnapshot());
  assert.deepEqual(findings, [], 'identity projection must report zero drift');
});

test('detects a changed scalar field', () => {
  const live = catalogFromSnapshot();
  live.catalog[0].costingMethod = 'TOTALLY-DIFFERENT';
  const findings = diffIndustryCatalog(INDUSTRY_BOOKKEEPING, live);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].field, 'costingMethod');
  assert.equal(findings[0].id, INDUSTRY_BOOKKEEPING[0].id);
});

test('detects added / removed industries', () => {
  const live = catalogFromSnapshot();
  const removed = live.catalog.pop()!; // in snapshot, not in live
  live.catalog.push({ ...removed, id: 'NEW.THING', name: 'Brand New Trade' }); // in live, not in snapshot
  const findings = diffIndustryCatalog(INDUSTRY_BOOKKEEPING, live);
  const presence = findings.filter((f) => f.field === 'presence');
  assert.ok(presence.some((f) => f.id === removed.id && /missing from snapshot/.test(f.detail)) === false);
  assert.ok(presence.some((f) => f.id === 'NEW.THING' && /missing from snapshot/.test(f.detail)));
  assert.ok(presence.some((f) => f.id === removed.id && /no longer in live catalog/.test(f.detail)));
});

test('detects KPI and account list drift (order-insensitive)', () => {
  const live = catalogFromSnapshot();
  // Reordering alone is NOT drift.
  live.catalog[0].kpis = [...live.catalog[0].kpis].reverse();
  assert.deepEqual(
    diffIndustryCatalog(INDUSTRY_BOOKKEEPING, live).filter((f) => f.id === live.catalog[0].id),
    [],
    'reordering KPIs is not drift',
  );
  // Adding a KPI IS drift.
  live.catalog[0].kpis = [...live.catalog[0].kpis, 'BrandNewKPI'];
  const findings = diffIndustryCatalog(INDUSTRY_BOOKKEEPING, live).filter((f) => f.field === 'kpis');
  assert.equal(findings.length, 1);
});
