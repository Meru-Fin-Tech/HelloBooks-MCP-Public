import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estimateAnnualCost } from '../src/tools/estimateAnnualCost.js';
import { listPlans } from '../src/tools/listPlans.js';

// Deterministic, offline — pin the baked pricing catalog so the known US rows
// hold (Pro: monthly 39.99, yearly list 399, charged 199 after the 50% US
// yearly offer).
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';

test('US Pro annual billing uses the annual total and computes the monthly saving', () => {
  const r = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual' });
  assert.equal(r.currency, 'USD');
  // Exactly the published charge: not the 399 list, not 199 discounted again,
  // and not 200, which is what computing 50% off 399 gives.
  assert.equal(r.planAnnualCost, 199);
  // monthly*12 (479.88) - annual (199): "save by paying yearly" (~59%), which
  // is NOT the 50% yearly offer.
  assert.equal(r.annualBillingSavings, 280.88);
  assert.equal(r.totalFirstYear, 199);
  assert.equal(r.companies?.yearlyOfferPct, 50);
});

test('US Pro monthly billing costs monthly*12 and shows no annual saving line', () => {
  const r = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'monthly' });
  assert.equal(r.planAnnualCost, 479.88);
  assert.equal(r.totalFirstYear, 479.88);
  // Saving vs monthly is still reported (what annual billing *would* save).
  assert.equal(r.annualBillingSavings, 280.88);
  // Monthly billing is never discounted, at any company count.
  assert.equal(r.companies?.yearlyOfferPct, 0);
});

test('the estimate equals the published yearly price for every plan in every market', () => {
  for (const plan of ['starter', 'pro', 'business', 'scale'] as const) {
    for (const p of listPlans({ plan }).plans[0].prices) {
      const r = estimateAnnualCost({ plan, country: p.country, billing: 'annual' });
      assert.equal(r.totalFirstYear, p.annual, `${p.country} ${plan}`);
    }
  }
});

test('outside India extra companies are charged on top and leave the offer alone', () => {
  const two = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual', companies: 3 });
  assert.equal(two.companies?.included, 1);
  assert.equal(two.companies?.extra, 2);
  assert.equal(two.companies?.yearlyOfferPct, 50);
  assert.equal(two.planAnnualCost, 199);
  assert.equal(two.extraCompaniesAnnualCost, 198);
  assert.equal(two.totalFirstYear, 397);
  assert.ok(two.lineItems.some((l) => l.kind === 'extra-company'));

  const starter = estimateAnnualCost({ plan: 'starter', country: 'GB', billing: 'annual', companies: 2 });
  assert.equal(starter.companies?.yearlyOfferPct, 0);
  assert.equal(starter.totalFirstYear, 130); // 65 + 65
});

test('in India extra companies deepen the yearly offer to 38% and stop there', () => {
  const at = (plan: 'starter' | 'pro', companies: number) =>
    estimateAnnualCost({ plan, country: 'IN', billing: 'annual', companies });
  assert.deepEqual([1, 2, 3, 12].map((n) => at('pro', n).companies?.yearlyOfferPct), [30, 30, 38, 38]);
  assert.equal(at('pro', 3).planAnnualCost, 3719); // round(5999 * 0.62), off the LIST price
  // Starter has no standing offer; it earns one by adding a company.
  assert.deepEqual([1, 2, 3].map((n) => at('starter', n).companies?.yearlyOfferPct), [0, 30, 38]);
  assert.equal(at('starter', 2).planAnnualCost, 1749); // round(2499 * 0.7)
});

test('Scale and Free have no company stepper', () => {
  // Scale sells unlimited companies, so a count cannot change its price.
  const scale = estimateAnnualCost({ plan: 'scale', country: 'US', billing: 'annual', companies: 9 });
  assert.equal(scale.companies, null);
  assert.equal(scale.extraCompaniesAnnualCost, 0);
  assert.equal(scale.planAnnualCost, 999);
  assert.ok(scale.warnings.some((w) => /unlimited companies/i.test(w)));

  // Free covers one company and cannot add more.
  const free = estimateAnnualCost({ plan: 'free', country: 'US', companies: 3 });
  assert.equal(free.companies, null);
  assert.equal(free.totalFirstYear, 0);
  assert.ok(free.warnings.some((w) => /one company/i.test(w)));
});

test('India keeps its own extra-company price and Scale stays off the yearly offer there', () => {
  const pro = estimateAnnualCost({ plan: 'pro', country: 'IN', billing: 'annual', companies: 2 });
  assert.equal(pro.currency, 'INR');
  assert.equal(pro.companies?.pricePerExtra.annual, 1499);
  assert.equal(pro.extraCompaniesAnnualCost, 1499);
  assert.equal(pro.planAnnualCost, 4199);   // 30% off the ₹5,999 yearly list

  // India is the one market where Scale keeps its yearly list price: there is
  // no offer on that rung; the year is about twelve monthly payments.
  const scale = estimateAnnualCost({ plan: 'scale', country: 'IN', billing: 'annual' });
  assert.equal(scale.planAnnualCost, 49999);
  // Paying yearly must therefore show NO saving worth the name here — an
  // estimator that reported one would advertise a discount nobody approved.
  const scaleMonthly = estimateAnnualCost({ plan: 'scale', country: 'IN', billing: 'monthly' });
  assert.equal(scaleMonthly.planAnnualCost, 50028);
  assert.ok(scale.annualBillingSavings <= 29,
    'India Scale must not advertise a yearly saving beyond the ₹29 rounding gap');
});

test('Free plan is zero-cost', () => {
  const r = estimateAnnualCost({ plan: 'free', country: 'US' });
  assert.equal(r.planAnnualCost, 0);
  assert.equal(r.totalFirstYear, 0);
  assert.equal(r.annualBillingSavings, 0);
});

test('add-ons and credit packs roll into the first-year total', () => {
  const base = estimateAnnualCost({ plan: 'business', country: 'US', billing: 'annual' });
  const withExtras = estimateAnnualCost({
    plan: 'business',
    country: 'US',
    billing: 'annual',
    addOns: ['warehouse-addon'],
    creditPacks: [{ id: 'boost', quantity: 2 }],
  });
  assert.ok(withExtras.totalFirstYear > base.totalFirstYear, 'extras must increase the total');
  assert.ok(withExtras.addOnsAnnualCost > 0, 'add-on must contribute an annual cost');
  assert.ok(withExtras.creditPacksOneTime > 0, 'packs must contribute a one-time cost');
  // total == plan + add-ons + packs + extra companies
  assert.equal(
    withExtras.totalFirstYear,
    Math.round((withExtras.planAnnualCost + withExtras.addOnsAnnualCost
      + withExtras.creditPacksOneTime + withExtras.extraCompaniesAnnualCost) * 100) / 100,
  );
  // A line item exists per component.
  assert.ok(withExtras.lineItems.some((l) => l.kind === 'add-on'));
  assert.ok(withExtras.lineItems.some((l) => l.kind === 'credit-pack' && l.recurrence === 'one-time'));
});

test('credit packs on Free warn that a paid plan is required', () => {
  const r = estimateAnnualCost({ plan: 'free', country: 'US', creditPacks: [{ id: 'boost' }] });
  assert.ok(r.warnings.some((w) => /paid plan/i.test(w)));
});

test('result shape is stable', () => {
  const r = estimateAnnualCost({ plan: 'starter', country: 'US' });
  assert.deepEqual(
    Object.keys(r).sort(),
    ['addOnsAnnualCost', 'annualBillingSavings', 'billing', 'companies', 'country',
     'creditPacksOneTime', 'currency', 'extraCompaniesAnnualCost', 'lineItems', 'note',
     'plan', 'planAnnualCost', 'planName', 'signupUrl', 'totalFirstYear', 'warnings'].sort(),
  );
});
