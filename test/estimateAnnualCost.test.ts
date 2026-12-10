import { test } from 'node:test';
import assert from 'node:assert/strict';

import { estimateAnnualCost } from '../src/tools/estimateAnnualCost.js';

// Deterministic, offline — pin the baked pricing catalog so the known US rows
// hold (Pro: monthly 39.99, yearly list 399, charged 279 after the 30% yearly
// offer).
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';

test('US Pro annual billing uses the annual total and computes the monthly saving', () => {
  const r = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual' });
  assert.equal(r.currency, 'USD');
  // The 30% yearly offer is already in the catalog's annual figure (399 -> 279);
  // at the included company count the quote must be exactly that, not 399 and
  // not 279 discounted a second time.
  assert.equal(r.planAnnualCost, 279);
  // monthly*12 (479.88) - annual (279) = 200.88. This is the "save by paying
  // yearly" figure (~42%), which is NOT the 30% yearly offer.
  assert.equal(r.annualBillingSavings, 200.88);
  assert.equal(r.totalFirstYear, 279);
  assert.equal(r.companies?.yearlyOfferPct, 30);
});

test('US Pro monthly billing costs monthly*12 and shows no annual saving line', () => {
  const r = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'monthly' });
  assert.equal(r.planAnnualCost, 479.88);
  assert.equal(r.totalFirstYear, 479.88);
  // Saving vs monthly is still reported (what annual billing *would* save).
  assert.equal(r.annualBillingSavings, 200.88);
  // Monthly billing is never discounted, at any company count.
  assert.equal(r.companies?.yearlyOfferPct, 0);
});

test('extra companies are charged on top and deepen the yearly offer to 38%', () => {
  const base = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual' });
  assert.equal(base.companies?.included, 4);
  assert.equal(base.companies?.extra, 0);
  assert.equal(base.extraCompaniesAnnualCost, 0);

  // One extra company: $99 on top, offer still at the 30% base rate.
  const one = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual', companies: 5 });
  assert.equal(one.companies?.extra, 1);
  assert.equal(one.extraCompaniesAnnualCost, 99);
  assert.equal(one.companies?.yearlyOfferPct, 30);
  assert.equal(one.planAnnualCost, 279);
  assert.equal(one.totalFirstYear, 378);

  // Two extra companies: the rate deepens to 38%, taken off the yearly LIST
  // price (399), replacing the 30% rather than compounding with it.
  const two = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual', companies: 6 });
  assert.equal(two.companies?.yearlyOfferPct, 38);
  assert.equal(two.planAnnualCost, 247);  // round(399 * 0.62)
  assert.equal(two.extraCompaniesAnnualCost, 198);
  assert.equal(two.totalFirstYear, 445);
  assert.ok(two.lineItems.some((l) => l.kind === 'extra-company'));

  // The ladder stops at 38% — nobody authored a third step.
  const many = estimateAnnualCost({ plan: 'pro', country: 'US', billing: 'annual', companies: 14 });
  assert.equal(many.companies?.yearlyOfferPct, 38);
  assert.equal(many.planAnnualCost, 247);
});

test('Starter earns its yearly offer by adding a company; Scale and Free have no stepper', () => {
  // Starter is out of the standing offer: at its one included company there is
  // no discount at all.
  const alone = estimateAnnualCost({ plan: 'starter', country: 'US', billing: 'annual' });
  assert.equal(alone.companies?.yearlyOfferPct, 0);
  assert.equal(alone.planAnnualCost, 149);

  // Add a company and it earns 30%, off its own yearly list (149).
  const two = estimateAnnualCost({ plan: 'starter', country: 'US', billing: 'annual', companies: 2 });
  assert.equal(two.companies?.yearlyOfferPct, 30);
  assert.equal(two.planAnnualCost, 104);  // round(149 * 0.7)
  assert.equal(two.extraCompaniesAnnualCost, 99);

  // Scale sells unlimited companies, so a count cannot change its price.
  const scale = estimateAnnualCost({ plan: 'scale', country: 'US', billing: 'annual', companies: 9 });
  assert.equal(scale.companies, null);
  assert.equal(scale.extraCompaniesAnnualCost, 0);
  assert.equal(scale.planAnnualCost, 1393);
  assert.ok(scale.warnings.some((w) => /unlimited companies/i.test(w)));

  // Free covers one company and cannot add more.
  const free = estimateAnnualCost({ plan: 'free', country: 'US', companies: 3 });
  assert.equal(free.companies, null);
  assert.equal(free.totalFirstYear, 0);
  assert.ok(free.warnings.some((w) => /one company/i.test(w)));
});

test('India keeps its own extra-company price and Scale stays off the yearly offer there', () => {
  const pro = estimateAnnualCost({ plan: 'pro', country: 'IN', billing: 'annual', companies: 5 });
  assert.equal(pro.currency, 'INR');
  assert.equal(pro.companies?.pricePerExtra.annual, 1499);
  assert.equal(pro.extraCompaniesAnnualCost, 1499);
  assert.equal(pro.planAnnualCost, 4199);   // 30% off the ₹5,999 yearly list

  // India is the one market where Scale keeps its yearly list price: there is
  // no offer on that rung, so there is nothing to discount. Raised from 19,999
  // on 2026-12-10 to about twelve monthly payments, which is the point.
  const scale = estimateAnnualCost({ plan: 'scale', country: 'IN', billing: 'annual' });
  assert.equal(scale.planAnnualCost, 39999);
  // Paying yearly must therefore show NO saving worth the name here — an
  // estimator that reported one would advertise a discount nobody approved.
  const scaleMonthly = estimateAnnualCost({ plan: 'scale', country: 'IN', billing: 'monthly' });
  assert.equal(scaleMonthly.planAnnualCost, 40068);
  assert.ok(scale.annualBillingSavings <= 69,
    'India Scale must not advertise a yearly saving beyond the ₹69 rounding gap');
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
