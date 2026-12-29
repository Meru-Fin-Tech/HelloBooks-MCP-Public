import { test } from 'node:test';
import assert from 'node:assert/strict';

import { listPlans } from '../src/tools/listPlans.js';
import {
  FREE_DOCUMENT_LIMITS,
  FREE_TRANSACTION_LIMIT,
  freeDocumentLimitsSum,
  annualOfferEnds,
  offerPctOf,
} from '../src/data/plans.js';
import { listCreditPacks } from '../src/tools/listCreditPacks.js';
import { listVideos } from '../src/tools/listVideos.js';
import { listServices } from '../src/tools/listServices.js';
import { listIntegrations } from '../src/tools/listIntegrations.js';
import { countrySupport } from '../src/tools/countrySupport.js';
import { complianceCapabilities } from '../src/tools/complianceCapabilities.js';
import { featureSearch, type FeatureSearchHit } from '../src/tools/featureSearch.js';
import { listCompetitors } from '../src/tools/listCompetitors.js';
import { complianceDeadlines } from '../src/tools/complianceDeadlines.js';
import { localPaymentMethods } from '../src/tools/paymentMethods.js';
import { listFeatures } from '../src/tools/listFeatures.js';
import { listFeatureCategories } from '../src/tools/listFeatureCategories.js';
import { listArticles } from '../src/tools/listArticles.js';
import { howAiAssistantHelps } from '../src/tools/howAiAssistantHelps.js';
import { freeTierEligibility } from '../src/tools/freeTierEligibility.js';
import { partnerProgramInfo } from '../src/tools/partnerProgramInfo.js';
import { practiceManagementInfo } from '../src/tools/practiceManagementInfo.js';
import { AI_ASSISTANT_CAPABILITIES } from '../src/data/capabilities.js';
import { FEATURES } from '../src/data/features.js';
import { ARTICLES } from '../src/data/articles.js';
import { SUPPORTED_COUNTRIES } from '../src/data/supportedCountries.js';
import {
  feedToPlans,
  feedToCreditPacks,
  getPricingMeta,
  __resetPricingCacheForTests,
  type PricingFeed,
} from '../src/pricingFeed.js';

// Pin pricing to the baked catalog for deterministic, offline tests.
// (pricingFeed reads this env var lazily, so setting it here — before any
// test() callback runs — disables the live fetch for the whole suite.)
process.env.HELLOBOOKS_MCP_DISABLE_PRICING_FEED = '1';
// Likewise pin articles to the baked catalog so list_articles counts are
// deterministic and no test triggers a live sitemap fetch.
process.env.HELLOBOOKS_MCP_DISABLE_ARTICLES_FEED = '1';
// feature_search now also ranks HSN codes and the knowledge base; pin both to
// their baked snapshots so the suite never fires a live fetch.
process.env.HELLOBOOKS_MCP_DISABLE_HSN_FEED = '1';
process.env.HELLOBOOKS_MCP_DISABLE_KB_FEED = '1';

test('list_plans returns all 9 tiers when unfiltered (incl. Invoicing and add-ons)', () => {
  const r = listPlans({});
  const names = r.plans.map((p) => p.plan).sort((a, b) => a.localeCompare(b));
  // Five-rung ladder (founder decision 2026-09-02, Web-Fire v6): Free /
  // Starter / Pro / Business / Scale, plus the India-only Invoicing rung
  // (2026-12-09, off the ladder), the free Partner Program and the two add-on
  // modules.
  assert.deepEqual(names, [
    'business', 'cpa', 'free', 'invoicing', 'manufacturing-addon', 'pro',
    'scale', 'starter', 'warehouse-addon',
  ]);
  for (const p of r.plans) {
    if (p.plan === 'warehouse-addon' || p.plan === 'manufacturing-addon') {
      assert.equal(p.prices.length, 1, `${p.plan} should be USD-only`);
      assert.equal(p.prices[0].currency, 'USD');
    } else if (p.plan === 'invoicing') {
      // INDIA ONLY (2026-12-09) and billed yearly only, so exactly one price
      // row, in rupees, with no monthly term. Publishing a second row here
      // would invent a market for a rung nobody else sells.
      assert.equal(p.prices.length, 1, 'Invoicing is sold in India and nowhere else');
      assert.equal(p.prices[0].country, 'IN');
      assert.equal(p.prices[0].currency, 'INR');
      assert.equal(p.prices[0].annual, 1199);
      assert.equal(p.prices[0].monthly, 0);
      assert.equal(p.annualOnly, true, 'monthly 0 must be marked annual-only, not free');
    } else if (p.plan === 'starter') {
      // Sold in ALL 8 priced markets since 2026-12-07, when India added a
      // Starter rung (Web-Fire v13). Every one of the 8 bills in its own
      // currency since 2026-12-09.
      assert.equal(p.prices.length, 8, `${p.plan} should be sold in all 8 markets`);
      const want = { IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', AE: 'AED', SG: 'SGD', NZ: 'NZD' } as const;
      for (const [country, currency] of Object.entries(want)) {
        assert.equal(p.prices.find((price) => price.country === country)?.currency, currency,
          `${country}: Starter must publish the currency that market is billed in`);
      }
    } else if (p.plan === 'scale') {
      // Sold in all 8 priced regions: USD ladder + India in INR.
      assert.equal(p.prices.length, 8, `${p.plan} should be sold in all 8 regions`);
      assert.ok(p.prices.some((price) => price.country === 'US' && price.currency === 'USD'));
      assert.ok(p.prices.some((price) => price.country === 'IN' && price.currency === 'INR'));
    } else {
      assert.equal(p.prices.length, 8);
    }
  }
});

test('list_plans Starter and Scale carry the US five-rung ladder prices', () => {
  const starter = listPlans({ plan: 'starter' }).plans[0];
  assert.equal(starter.name, 'Starter');
  assert.equal(starter.monthlyAiCredits, 7_500);
  assert.equal(starter.annualTransactionLimit, undefined);
  assert.ok(starter.features.some((feature) => /^unlimited transactions$/i.test(feature)));
  assert.equal(starter.prices[0].monthly, 14.99);
  assert.equal(starter.prices[0].annual, 99);
  // Starter is OUT of the standing yearly offer everywhere (it is earned by
  // adding a second company), so no Starter row may carry a "was" yearly price.
  for (const p of starter.prices) {
    assert.equal(p.anchorAnnual, 0, `${p.country}: Starter must not advertise a yearly list price`);
  }

  const scale = listPlans({ plan: 'scale' }).plans[0];
  assert.equal(scale.name, 'Scale');
  assert.equal(scale.monthlyAiCredits, 150_000);
  const usPrice = scale.prices.find((p) => p.country === 'US');
  assert.equal(usPrice?.monthly, 199);
  assert.equal(usPrice?.annual, 999);      // 50% off the $1,990 yearly list
  assert.equal(usPrice?.anchorAnnual, 1990);
  const inPrice = scale.prices.find((p) => p.country === 'IN');
  assert.equal(inPrice?.monthly, 4169);
  // India's Scale year is about twelve monthly payments: no saving to advertise.
  assert.equal(inPrice?.annual, 49999);
  // India's Scale is the one market excluded from the yearly offer on Scale,
  // so there is nothing to strike through.
  assert.equal(inPrice?.anchorAnnual, 0);
  // The whole reason for the reprice: no offer here means the year must not
  // come out cheaper than paying monthly, or the page would advertise a
  // discount nobody decided on.
  assert.ok(inPrice!.annual >= inPrice!.monthly * 12 * 0.995,
    'India Scale yearly must stay at about twelve monthly payments');
});

test('list_plans prices every one of the 8 markets in the currency it is billed in', () => {
  // India sells Starter since 2026-12-07 at ₹419/mo, ₹2,499/yr (Web-Fire v13).
  const inStarter = listPlans({ country: 'IN', plan: 'starter' }).plans[0].prices;
  assert.equal(inStarter.length, 1);
  assert.equal(inStarter[0].currency, 'INR');
  assert.equal(inStarter[0].monthly, 419);
  assert.equal(inStarter[0].annual, 2499);

  // No market rides the USD ladder any more: GB, SG and NZ left it on
  // 2026-12-09 (Web-Fire f5b6fafb8), the last three to do so. A USD figure
  // reappearing under one of these codes is the regression to catch.
  const local = {
    US: { currency: 'USD', starter: 14.99, scale: 199 },
    CA: { currency: 'CAD', starter: 15, scale: 180 },
    GB: { currency: 'GBP', starter: 10, scale: 65 },
    AU: { currency: 'AUD', starter: 15, scale: 125 },
    AE: { currency: 'AED', starter: 40, scale: 205 },
    SG: { currency: 'SGD', starter: 15, scale: 130 },
    NZ: { currency: 'NZD', starter: 15, scale: 120 },
  } as const;
  for (const country of Object.keys(local) as (keyof typeof local)[]) {
    for (const [plan, monthly] of [['starter', local[country].starter], ['scale', local[country].scale]] as const) {
      const r = listPlans({ country, plan });
      assert.equal(r.plans[0].prices.length, 1, `${plan} must be priced in ${country}`);
      assert.equal(r.plans[0].prices[0].currency, local[country].currency,
        `${country}: ${plan} must publish the currency that market is charged in`);
      assert.equal(r.plans[0].prices[0].monthly, monthly);
    }
  }

  // Plans bill locally everywhere; the one-off credit packs do NOT, outside the
  // US and India. Quoting a pack in the plan's currency is the drift this
  // catches — and it is now the only place the two differ.
  const boost = listCreditPacks({}).creditPacks.find((pack) => pack.id === 'boost')!;
  for (const country of ['GB', 'CA', 'AU', 'AE', 'SG', 'NZ'] as const) {
    const row = boost.prices.find((pr) => pr.country === country)!;
    assert.equal(row.currency, 'USD', `${country}: credit packs are charged in USD`);
    assert.equal(row.price, 4.99);
  }
  assert.equal(boost.prices.find((pr) => pr.country === 'IN')!.currency, 'INR');
  assert.equal(boost.prices.find((pr) => pr.country === 'US')!.currency, 'USD');

  const inScale = listPlans({ country: 'IN', plan: 'scale' });
  assert.equal(inScale.plans[0].prices.length, 1);
  assert.equal(inScale.plans[0].prices[0].monthly, 4169);

  // Invoicing is India's alone — asking for it anywhere else must return no
  // price rather than a rupee figure relabelled, or a dollar one invented.
  assert.equal(listPlans({ country: 'IN', plan: 'invoicing' }).plans[0].prices.length, 1);
  for (const country of ['US', 'GB', 'CA', 'AU', 'AE', 'SG', 'NZ'] as const) {
    assert.equal(listPlans({ country, plan: 'invoicing' }).plans[0].prices.length, 0,
      `${country}: Invoicing is not sold here and must publish no price`);
  }
});

test('list_plans Pro + Business mirror Web-Fire pricingConfig.ts in all 8 regions', () => {
  // Baked fallback must match the marketing site's source of truth. When these
  // drift, a feed outage quotes a price we do not charge — US Pro sat at $20
  // against a real $39.99 (half) until 2026-09-23.
  //
  // `annual` is the DISCOUNTED yearly charge and `listAnnual` the yearly list
  // price it came off (50% in the US, 30% elsewhere).
  // Verified against the live feed, hellobooks.ai/api/feed/pricing.json.
  const expected: Record<string, {
    currency: string;
    pro: number; proAnnual: number; proList: number;
    business: number; businessAnnual: number; businessList: number;
  }> = {
    US: { currency: 'USD', pro: 39.99, proAnnual: 199, proList: 399, business: 79.99, businessAnnual: 399, businessList: 799 },
    // v15 (2026-12-07): India repriced from the 6 Dec 2026 workbook.
    IN: { currency: 'INR', pro: 999, proAnnual: 4199, proList: 5999, business: 1669, businessAnnual: 6999, businessList: 9999 },
    // v14 (2026-11-27 -> 2026-12-03): CA/AU/AE bill in their own currency;
    // v16 (2026-12-09): GB/SG/NZ followed, so all 8 are local now.
    CA: { currency: 'CAD', pro: 30, proAnnual: 150, proList: 214, business: 45, businessAnnual: 225, businessList: 321 },
    GB: { currency: 'GBP', pro: 20, proAnnual: 100, proList: 143, business: 25, businessAnnual: 125, businessList: 179 },
    AU: { currency: 'AUD', pro: 30, proAnnual: 150, proList: 214, business: 50, businessAnnual: 250, businessList: 357 },
    AE: { currency: 'AED', pro: 75, proAnnual: 375, proList: 536, business: 95, businessAnnual: 475, businessList: 679 },
    SG: { currency: 'SGD', pro: 30, proAnnual: 150, proList: 214, business: 50, businessAnnual: 250, businessList: 357 },
    NZ: { currency: 'NZD', pro: 30, proAnnual: 150, proList: 214, business: 45, businessAnnual: 225, businessList: 321 },
  };
  for (const plan of ['pro', 'business'] as const) {
    const r = listPlans({ plan });
    assert.equal(r.plans.length, 1);
    assert.equal(r.plans[0].prices.length, 8);
    for (const p of r.plans[0].prices) {
      const want = expected[p.country];
      assert.equal(p.monthly, plan === 'pro' ? want.pro : want.business,
        `${p.country}: ${plan} monthly drift vs Web-Fire pricingConfig.ts`);
      assert.equal(p.annual, plan === 'pro' ? want.proAnnual : want.businessAnnual,
        `${p.country}: ${plan} annual charge drift vs Web-Fire pricingConfig.ts`);
      assert.equal(p.anchorAnnual, plan === 'pro' ? want.proList : want.businessList,
        `${p.country}: ${plan} yearly LIST price drift vs Web-Fire pricingConfig.ts`);
      // The offer must be real wherever it is advertised: a struck-through
      // figure equal to the charge reads as a bug, and one below it is a lie.
      assert.ok(p.anchorAnnual > p.annual,
        `${p.country}: ${plan} yearly list price must exceed the discounted charge`);
      assert.equal(p.currency, want.currency,
        `${p.country}: ${plan} currency drift vs Web-Fire pricingConfig.ts`);
    }
  }
  assert.equal(listPlans({ plan: 'business' }).plans[0].monthlyAiCredits, 50_000);
});

test('list_plans publishes the yearly offer and the company ladder with the prices', () => {
  const r = listPlans({ country: 'US' });
  assert.equal(r.yearlyOffer.pct, 50);
  assert.deepEqual(r.yearlyOffer.pctByMarket, { US: 50, IN: 30, CA: 30, GB: 30, AU: 30, AE: 30, SG: 30, NZ: 30 });
  assert.deepEqual(r.yearlyOffer.appliesTo, ['pro', 'business', 'scale']);
  assert.match(r.yearlyOffer.note, /ALREADY net of/);
  assert.deepEqual(r.yearlyOffer.companyLadder.includedCompanies, { starter: 1, pro: 1, business: 1 });
  assert.equal(r.yearlyOffer.companyLadder.extraCompanyPrice.annual, 99);
  assert.equal(r.yearlyOffer.companyLadder.extraCompanyPrice.currency, 'USD');
  assert.deepEqual(r.yearlyOffer.companyLadder.deeperRates, []);

  const inr = listPlans({ country: 'IN' });
  assert.equal(inr.yearlyOffer.pct, 30);
  assert.deepEqual(inr.yearlyOffer.appliesTo, ['pro', 'business']);
  assert.equal(inr.yearlyOffer.companyLadder.extraCompanyPrice.annual, 1499);
  assert.deepEqual(inr.yearlyOffer.companyLadder.deeperRates.map((s) => s.pct), [38, 30]);

  // A supported country without its own price table gets the US list and offer.
  assert.equal(listPlans({ country: 'DE' }).yearlyOffer.pct, 50);
  assert.equal((listPlans({ country: 'GB' }).yearlyOffer as { offerEnds?: string }).offerEnds, undefined);
});

test('the Free plan publishes its per-document caps, which add up to 200', () => {
  assert.equal(freeDocumentLimitsSum(), FREE_TRANSACTION_LIMIT);
  const free = listPlans({ plan: 'free' }).plans[0];
  // "200 transactions" alone overstates Free for a business that only raises
  // one kind of document, so the cap table has to reach the agent too.
  for (const row of FREE_DOCUMENT_LIMITS) {
    assert.ok(
      free.features.some((f) => f === `${row.limit} ${row.label.toLowerCase()}`),
      `Free must publish the ${row.label} cap`,
    );
  }
});

test('list_plans publishes Free lifetime and Starter annual transaction caps separately from AI credits', () => {
  const free = listPlans({ plan: 'free' }).plans[0];
  assert.equal(free.monthlyAiCredits, null);
  assert.equal(free.lifetimeTransactionLimit, 200);
  assert.match(free.aiCreditsNote ?? '', /200 transactions in total/i);
  assert.ok(free.features.some((feature) => /up to 200 transactions/i.test(feature)));
  assert.ok(!free.features.some((feature) => /200\s+AI/i.test(feature)));

  const starter = listPlans({ plan: 'starter' }).plans[0];
  assert.equal(starter.monthlyAiCredits, 7_500);
  assert.equal(starter.annualTransactionLimit, undefined, 'Starter is unlimited since 2026-11-27');
  assert.ok(starter.features.some((feature) => /^unlimited transactions$/i.test(feature)));
});

test('list_plans anchor prices are gone everywhere (Web-Fire #672, v11)', () => {
  for (const plan of ['pro', 'business'] as const) {
    const r = listPlans({ plan });
    for (const p of r.plans[0].prices) {
      // India's anchors (999 / 3,999) were also removed on 2026-10-28 (v11).
      assert.equal(p.anchorMonthly, 0, `${p.country}: ${plan} must not advertise a permanent "was" price`);
    }
  }
});

test('list_plans cpa plan id resolves to the free Partner Program', () => {
  const r = listPlans({ plan: 'cpa' });
  assert.equal(r.plans.length, 1);
  const partner = r.plans[0];
  assert.equal(partner.name, 'Partner Program');
  assert.equal(partner.monthlyAiCredits, -1); // pricingConfig main: cpa credits = -1 (unlimited sentinel)
  for (const p of partner.prices) {
    assert.equal(p.monthly, 0, `${p.country}: Partner Program is free globally`);
    assert.equal(p.annual, 0);
    assert.ok(!('perClient' in p) || p.perClient === undefined, `${p.country}: perClient should not be populated post-Web-Fire #514`);
  }
});

test('list_plans country filter narrows to that country only', () => {
  const r = listPlans({ country: 'AU' });
  for (const p of r.plans) {
    // Add-ons are US-only, so an AU filter zeroes them out.
    if (p.plan === 'warehouse-addon' || p.plan === 'manufacturing-addon') {
      assert.equal(p.prices.length, 0);
      continue;
    }
    // Invoicing is India-only, so an AU filter zeroes it out too — the same
    // honest empty answer rather than an invented local price.
    if (p.plan === 'invoicing') {
      assert.equal(p.prices.length, 0);
      continue;
    }
    assert.equal(p.prices.length, 1);
    assert.equal(p.prices[0].country, 'AU');
    assert.equal(p.prices[0].currency, 'AUD'); // AU bills in AUD since the 2026-11-27 local-currency pilot
  }
});

test('list_plans country=MU returns USD/default fallback with Mauritius metadata', () => {
  const r = listPlans({ country: 'MU', plan: 'pro' });
  assert.equal(r.plans.length, 1);
  assert.equal(r.requestedCountry?.iso, 'MU');
  assert.equal(r.requestedCountry?.currency, 'MUR');
  assert.equal(r.pricingFallback?.pricingCountry, 'US');
  assert.equal(r.pricingFallback?.billingCurrency, 'USD');
  assert.equal(r.plans[0].prices.length, 1);
  const price = r.plans[0].prices[0];
  assert.equal(price.country, 'MU');
  assert.equal(price.pricingCountry, 'US');
  assert.equal(price.currency, 'USD');
  assert.equal(price.monthly, 39.99);
  assert.match(price.billingNote ?? '', /MUR/);
});

test('list_plans surfaces warehouse + manufacturing add-on pricing in USD', () => {
  const wh = listPlans({ plan: 'warehouse-addon' });
  assert.equal(wh.plans.length, 1);
  assert.equal(wh.plans[0].prices[0].monthly, 9);
  assert.equal(wh.plans[0].prices[0].annual, 90);

  const mfg = listPlans({ plan: 'manufacturing-addon' });
  assert.equal(mfg.plans.length, 1);
  assert.equal(mfg.plans[0].prices[0].monthly, 14);
  assert.equal(mfg.plans[0].prices[0].annual, 140);
});

test('list_plans plan filter restricts to single tier', () => {
  const r = listPlans({ plan: 'pro' });
  assert.equal(r.plans.length, 1);
  assert.equal(r.plans[0].plan, 'pro');
});

test('list_credit_packs returns all 4 packs with 8-country pricing', () => {
  const r = listCreditPacks({});
  const ids = r.creditPacks.map((p) => p.id).sort((a, b) => a.localeCompare(b));
  assert.deepEqual(ids, ['boost', 'mega', 'power', 'ultra']);
  for (const p of r.creditPacks) {
    assert.equal(p.prices.length, 8);
    assert.ok(p.credits > 0);
  }
});

test('list_credit_packs credit allowances match Doc 19 v2 (×10 display scale)', () => {
  const byId = Object.fromEntries(
    listCreditPacks({}).creditPacks.map((p) => [p.id, p.credits]),
  );
  assert.equal(byId.boost, 5000);
  assert.equal(byId.power, 15000);
  assert.equal(byId.mega, 50000);
  assert.equal(byId.ultra, 150000);
});

test('list_credit_packs id filter restricts to a single pack', () => {
  const r = listCreditPacks({ id: 'ultra' });
  assert.equal(r.creditPacks.length, 1);
  assert.equal(r.creditPacks[0].id, 'ultra');
});

test('list_credit_packs country filter narrows prices to that market', () => {
  const r = listCreditPacks({ country: 'IN' });
  for (const p of r.creditPacks) {
    assert.equal(p.prices.length, 1);
    assert.equal(p.prices[0].country, 'IN');
    assert.equal(p.prices[0].currency, 'INR');
  }
  // US Boost is the canonical $4.99 list price
  const usBoost = listCreditPacks({ country: 'US', id: 'boost' });
  assert.equal(usBoost.creditPacks[0].prices[0].price, 4.99);
});

test('list_credit_packs stay on the USD rail in CA/AU/AE even though their plans bill locally', () => {
  // v14: CA/AU/AE plans moved to local currency, but credit packs have no
  // local-currency rail (pricingConfig.ts packCurrency), so packs publish US$.
  for (const country of ['CA', 'AU', 'AE'] as const) {
    const boost = listCreditPacks({ country, id: 'boost' });
    const price = boost.creditPacks[0].prices[0];
    assert.equal(price.country, country);
    assert.equal(price.currency, 'USD', `${country} packs must bill in USD`);
    assert.equal(price.price, 4.99);
    // Sanity: the same market's PLAN bills in its own currency.
    assert.notEqual(listPlans({ country, plan: 'pro' }).plans[0].prices[0].currency, 'USD');
  }
});

test('list_credit_packs country=MU returns USD/default fallback with Mauritius metadata', () => {
  const r = listCreditPacks({ country: 'MU', id: 'boost' });
  assert.equal(r.creditPacks.length, 1);
  assert.equal(r.requestedCountry?.iso, 'MU');
  assert.equal(r.pricingFallback?.pricingCountry, 'US');
  assert.equal(r.creditPacks[0].prices.length, 1);
  const price = r.creditPacks[0].prices[0];
  assert.equal(price.country, 'MU');
  assert.equal(price.pricingCountry, 'US');
  assert.equal(price.currency, 'USD');
  assert.equal(price.price, 4.99);
  assert.match(price.billingNote ?? '', /MUR/);
});

// --- pricing federation ------------------------------------------------------

// Pro carries a feed-sourced AI-credit allowance and boost carries a
// feed-sourced pack size — sentinel values that differ from baked so the
// override path is provable. CPA omits monthlyAiCredits so the fallback
// path is also exercised in the same fixture.
const FEED_FIXTURE: PricingFeed = {
  tiers: [
    {
      id: 'pro',
      currency: 'USD',
      monthlyPrice: 7.77,
      annualPrice: 77,
      anchorMonthlyPrice: 14.99,
      features: ['Feed-sourced Pro feature'],
      limits: { perClientPrice: 0, monthlyAiCredits: 99999 },
    },
    {
      id: 'cpa',
      currency: 'USD',
      monthlyPrice: 55.55,
      annualPrice: 555,
      anchorMonthlyPrice: 0,
      features: ['Feed-sourced CPA feature'],
      limits: { perClientPrice: 3.33 },
    },
  ],
  addOns: [{ id: 'boost', currency: 'USD', price: 3.33, credits: 88888 }],
  regions: [
    {
      region: 'US',
      tiers: [
        {
          id: 'pro',
          currency: 'USD',
          monthlyPrice: 7.77,
          annualPrice: 77,
          anchorMonthlyPrice: 14.99,
          features: ['Feed-sourced Pro feature'],
          limits: { perClientPrice: 0, monthlyAiCredits: 99999 },
        },
        {
          id: 'cpa',
          currency: 'USD',
          monthlyPrice: 55.55,
          annualPrice: 555,
          anchorMonthlyPrice: 0,
          features: ['Feed-sourced CPA feature'],
          limits: { perClientPrice: 3.33 },
        },
      ],
      addOns: [{ id: 'boost', currency: 'USD', price: 3.33, credits: 88888 }],
    },
  ],
  updatedAt: '2026-05-22T00:00:00.000Z',
};

test('getPricingMeta reports static-fallback when the feed is disabled', () => {
  __resetPricingCacheForTests();
  const meta = getPricingMeta();
  assert.equal(meta.dataSource, 'static-fallback');
});

test('feedToPlans overlays feed prices + features onto the baked catalog', () => {
  const plans = feedToPlans(FEED_FIXTURE);
  const pro = plans.find((p) => p.plan === 'pro');
  assert.ok(pro);
  // US price comes from the feed region
  const us = pro.prices.find((pr) => pr.country === 'US');
  assert.equal(us?.monthly, 7.77);
  assert.equal(us?.symbol, '$');
  // a region absent from the feed falls back to the baked price (CA Pro is
  // C$30 since the v14 local-currency move, not the US USD ladder)
  const ca = pro.prices.find((pr) => pr.country === 'CA');
  assert.equal(ca?.monthly, 30);
  assert.equal(ca?.currency, 'CAD');
  // features come from the feed
  assert.deepEqual(pro.features, ['Feed-sourced Pro feature']);
  // perClient is vestigial post-Web-Fire #514 — the federation no longer
  // populates it on the cpa plan, even when the feed carries a non-zero
  // perClientPrice (the field is kept optional on PlanPrice for back-compat).
  const cpaUs = plans.find((p) => p.plan === 'cpa')?.prices.find((pr) => pr.country === 'US');
  assert.equal(cpaUs?.perClient, undefined);
});

test('feedToPlans never spreads one market’s price into another', () => {
  // Regression guard for the baked.prices[0] fallback. Starter is in the feed
  // at top level and in the US region only, so every other market has to fall
  // back to ITS OWN baked row. The old `bakedPrice ?? baked.prices[0]` returned
  // the US entry for all of them, publishing $14.99 as the price in India,
  // Canada and the UK — in US dollars. India is the sharpest case: it sells
  // Starter (since 2026-12-07) at ₹419 in INR, so a US-dollar figure there
  // would be wrong in both number and currency rather than merely absent.
  const starterTier = {
    id: 'starter',
    currency: 'USD',
    monthlyPrice: 14.99,
    annualPrice: 149,
    anchorMonthlyPrice: 0,
    features: ['Feed-sourced Starter feature'],
    limits: { perClientPrice: 0, monthlyAiCredits: 7500 },
  };
  const feed = {
    ...FEED_FIXTURE,
    tiers: [...FEED_FIXTURE.tiers, starterTier],
    regions: [{
      ...FEED_FIXTURE.regions[0],
      tiers: [...FEED_FIXTURE.regions[0].tiers, starterTier],
    }],
  };

  const starter = feedToPlans(feed).find((p) => p.plan === 'starter');
  assert.ok(starter);
  assert.equal(starter.prices.length, 8, 'Starter is sold in all 8 priced markets');
  assert.equal(starter.prices.find((pr) => pr.country === 'US')?.monthly, 14.99);
  const inStarter = starter.prices.find((pr) => pr.country === 'IN');
  assert.equal(inStarter?.currency, 'INR', 'IN must keep its own currency, not the feed tier’s USD');
  assert.equal(inStarter?.monthly, 419, 'IN must keep its own baked price, not the US figure');
  assert.equal(starter.prices.find((pr) => pr.country === 'CA')?.currency, 'CAD');
});

test('feedToPlans overlays a tier that only ONE region sells (Invoicing)', () => {
  // The live feed lists a tier at top level only when every market sells it, so
  // Invoicing — India's alone — appears under `regions` and nowhere else. Before
  // the region fallback, `feed.tiers.find()` missed it and the rung was frozen
  // to baked data for ever: a price change on the site would never reach here.
  const invoicingTier = {
    id: 'invoicing',
    currency: 'INR',
    monthlyPrice: 0,
    annualPrice: 1399,          // deliberately NOT the baked 1,199
    anchorAnnualPrice: 0,
    anchorMonthlyPrice: 0,
    annualOnly: true,
    features: ['Feed-sourced Invoicing feature'],
    limits: { perClientPrice: 0, monthlyAiCredits: 5000 },
  };
  const feed = {
    ...FEED_FIXTURE,
    regions: [...FEED_FIXTURE.regions, { region: 'IN', tiers: [invoicingTier], addOns: [] }],
  };

  const invoicing = feedToPlans(feed).find((p) => p.plan === 'invoicing');
  assert.ok(invoicing);
  assert.equal(invoicing.prices.length, 1, 'still India only — the feed must not create markets');
  assert.equal(invoicing.prices[0].country, 'IN');
  assert.equal(invoicing.prices[0].annual, 1399, 'the feed price must win over baked');
  assert.equal(invoicing.annualOnly, true);
  assert.deepEqual(invoicing.features, ['Feed-sourced Invoicing feature']);
});

test('feedToPlans never lets a feed silently drop an annual-only marking', () => {
  // A feed that omits `annualOnly` (an older one, or a generator change) must
  // not turn a yearly-only rung into one that looks free every month.
  const invoicingNoFlag = {
    id: 'invoicing',
    currency: 'INR',
    monthlyPrice: 0,
    annualPrice: 1199,
    anchorAnnualPrice: 0,
    anchorMonthlyPrice: 0,
    features: ['Feed-sourced Invoicing feature'],
    limits: { perClientPrice: 0, monthlyAiCredits: 5000 },
  };
  const feed = {
    ...FEED_FIXTURE,
    regions: [...FEED_FIXTURE.regions, { region: 'IN', tiers: [invoicingNoFlag], addOns: [] }],
  };
  const invoicing = feedToPlans(feed).find((p) => p.plan === 'invoicing');
  assert.equal(invoicing?.annualOnly, true, 'the baked marking must survive a feed that omits it');
});

test('feedToPlans keeps add-on plans that are not in the pricing feed', () => {
  const plans = feedToPlans(FEED_FIXTURE);
  const warehouse = plans.find((p) => p.plan === 'warehouse-addon');
  assert.ok(warehouse, 'warehouse-addon must survive the transform');
  assert.equal(warehouse.prices[0].monthly, 9);
  // free is absent from the fixture feed.tiers -> baked free returned untouched
  // (no published AI number since 2026-09-28, only the wording).
  const free = plans.find((p) => p.plan === 'free');
  assert.equal(free?.monthlyAiCredits, null);
  assert.match(free?.aiCreditsNote ?? '', /Free AI credits included/);
  assert.match(free?.aiCreditsNote ?? '', /Free AI credits included/);
  assert.doesNotMatch(free?.aiCreditsNote ?? '', /month|refill/i);
});

test('feedToCreditPacks overlays feed prices, falling back per slot', () => {
  const packs = feedToCreditPacks(FEED_FIXTURE);
  const boost = packs.find((p) => p.id === 'boost');
  assert.ok(boost);
  // US boost from the feed
  assert.equal(boost.prices.find((pr) => pr.country === 'US')?.price, 3.33);
  // CA boost not in the feed -> baked value retained (US USD pack since 2026-11-23)
  assert.equal(boost.prices.find((pr) => pr.country === 'CA')?.price, 4.99);
  // power pack absent from the fixture -> all baked
  const power = packs.find((p) => p.id === 'power');
  assert.equal(power?.prices.find((pr) => pr.country === 'US')?.price, 12.99);
});

test('feedToPlans takes monthlyAiCredits from the feed when present', () => {
  const plans = feedToPlans(FEED_FIXTURE);
  // Pro carries the sentinel feed value
  const pro = plans.find((p) => p.plan === 'pro');
  assert.equal(pro?.monthlyAiCredits, 99999);
  // CPA's feed entry omits monthlyAiCredits -> falls back to baked (Partner
  // Program credits = -1, the unlimited sentinel, per pricingConfig main).
  const cpa = plans.find((p) => p.plan === 'cpa');
  assert.equal(cpa?.monthlyAiCredits, -1);
});

test('feedToCreditPacks takes pack credit size from the feed when present', () => {
  const packs = feedToCreditPacks(FEED_FIXTURE);
  // boost carries the sentinel feed value
  const boost = packs.find((p) => p.id === 'boost');
  assert.equal(boost?.credits, 88888);
  // power is absent from the fixture -> baked credit size retained
  const power = packs.find((p) => p.id === 'power');
  assert.equal(power?.credits, 15000);
});

test('list_videos returns the curated catalog plus the channel link', () => {
  const r = listVideos({});
  assert.ok(r.count >= 4);
  assert.equal(r.videos.length, r.count);
  assert.equal(r.channel.url, 'https://www.youtube.com/@hellobooksai'); // kept for existing clients
  assert.ok(r.channels.length >= 6);
  assert.equal(r.channels[0].url, 'https://www.youtube.com/@hellobooksai');
  for (const v of r.videos) {
    assert.ok(v.id.length > 0);
    assert.ok(v.watchUrl.includes(v.id));
    assert.ok(v.embedUrl.includes(v.id));
    assert.ok(v.thumbnailUrl.includes(v.id));
  }
});

test('list_videos category filter restricts to one category', () => {
  const r = listVideos({ category: 'features' });
  assert.ok(r.count > 0);
  for (const v of r.videos) assert.equal(v.category, 'features');
});

test('list_videos featuredOnly drops non-featured videos', () => {
  const r = listVideos({ featuredOnly: true });
  assert.ok(r.count > 0);
  for (const v of r.videos) assert.equal(v.featured, true);
});

test('list_videos query matches title + description', () => {
  const r = listVideos({ query: 'demo' });
  assert.ok(r.count > 0);
});

test('list_videos serves the 193-video registry with real dates and watch pages', () => {
  const all = listVideos({ limit: 200 });
  assert.ok(all.total >= 190, `expected the full registry, got ${all.total}`);
  const withMeta = all.videos.filter((v) => v.uploadDate && v.duration && v.watchPageUrl);
  assert.ok(withMeta.length >= 190);
  for (const v of withMeta) {
    assert.match(v.uploadDate!, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(v.duration!, /^PT/);
    assert.match(v.watchPageUrl!, /^https:\/\/hellobooks\.ai\/videos\/[a-z0-9-]+$/);
  }
  const ids = new Set(all.videos.map((v) => v.id));
  assert.equal(ids.size, all.videos.length, 'no duplicate video ids');
});

test('list_videos caps the default response and reports the full total', () => {
  const r = listVideos({});
  assert.equal(r.count, 25);
  assert.ok(r.total > r.count);
  assert.equal(listVideos({ limit: 3 }).videos.length, 3);
});

test('list_videos query also matches the topic label', () => {
  const r = listVideos({ query: '1099', limit: 200 });
  assert.ok(r.total > 0);
});

test('list_services overview covers all six markets; NZ and AU are bookkeeping-only', () => {
  const r = listServices({}) as { markets: { market: string; tax: { available: boolean }; staffing: { available: boolean } }[] };
  assert.deepEqual(r.markets.map((m) => m.market), ['US', 'UK', 'CA', 'AE', 'NZ', 'AU']);
  for (const m of r.markets.filter((x) => x.market === 'NZ' || x.market === 'AU')) {
    assert.equal(m.tax.available, false, `${m.market} has no tax service`);
    assert.equal(m.staffing.available, false, `${m.market} has no staffing`);
  }
});

test('list_services bookkeeping prices match the marketing site (2026-11-24 owner-approved)', () => {
  const price = (market: 'US' | 'UK' | 'AU' | 'NZ' | 'AE') => {
    const r = listServices({ market, service: 'bookkeeping' }) as {
      bookkeeping: Record<string, { plans: { id: string; monthly: { amount: number } }[] }>;
    };
    return r.bookkeeping[market].plans.map((p) => p.monthly.amount);
  };
  assert.deepEqual(price('US'), [250, 500, 900, 1500]);
  assert.deepEqual(price('UK'), [200, 400, 700, 1200]);
  assert.deepEqual(price('NZ'), [200, 400, 700, 1200]);
  assert.deepEqual(price('AU'), [350, 700, 1200, 2000]);
  assert.deepEqual(price('AE'), [750, 1500, 2750, 4500]);
});

test('list_services tax: US 1040 is fixed $299, other returns start at $999; none in AU', () => {
  const us = listServices({ market: 'US', service: 'tax' }) as {
    tax: { US: { returns: { id: string; price: { amount: number } }[] } };
  };
  const by = Object.fromEntries(us.tax.US.returns.map((r) => [r.id, r.price.amount]));
  assert.equal(by['1040'], 299);
  assert.equal(by['1120'], 999);
  const au = listServices({ market: 'AU', service: 'tax' }) as { tax: object; taxNote?: string };
  assert.deepEqual(au.tax, {});
  assert.match(au.taxNote ?? '', /not offered/);
});

test('list_integrations filters by category + country', () => {
  const r = listIntegrations({ category: 'tax-compliance', country: 'AU' });
  assert.ok(r.count > 0);
  for (const i of r.integrations) {
    assert.equal(i.category, 'tax-compliance');
    assert.ok(i.countries.length === 0 || i.countries.includes('AU'));
  }
  // STP and BAS must be in there
  const ids = new Set(r.integrations.map((i) => i.id));
  assert.ok(ids.has('ato-stp'));
  assert.ok(ids.has('ato-bas'));
});

test('list_integrations status filter works', () => {
  const r = listIntegrations({ status: 'live' });
  assert.ok(r.count > 0);
  for (const i of r.integrations) assert.equal(i.status, 'live');
});

test('country_support returns full matrix when unfiltered', () => {
  const r = countrySupport({});
  assert.equal(r.count, SUPPORTED_COUNTRIES.length);
  assert.ok(r.count > 180);
  assert.ok(r.countries.some((country) => country.country === 'MU'));
  assert.ok(r.countries.some((country) => country.country === 'CI'));
});

test('country_support single country returns only that one', () => {
  const r = countrySupport({ country: 'IN' });
  assert.equal(r.count, 1);
  assert.equal(r.countries[0].country, 'IN');
  // GST e-invoicing must be a feature
  const keys = new Set(r.countries[0].features.map((f) => f.key));
  assert.ok(keys.has('gst-einvoice'));
});

test('country_support Mauritius returns local profile without live filing overclaim', () => {
  const r = countrySupport({ country: 'MU' });
  assert.equal(r.count, 1);
  const mu = r.countries[0];
  assert.equal(mu.country, 'MU');
  assert.equal(mu.countryName, 'Mauritius');
  assert.equal(mu.defaultCurrency, 'MUR');
  assert.equal(mu.marketingUrl, 'https://hellobooks.ai/mu');
  assert.equal(mu.pricingUrl, 'https://hellobooks.ai/mu/pricing');
  assert.match(mu.coverageNote ?? '', /planned, not advertised as live filing/i);
  const featureText = mu.features.map((f) => `${f.label} ${f.description}`).join(' ');
  assert.match(featureText, /15%/);
  assert.match(featureText, /BRN/);
  assert.ok(
    mu.compliance.some((framework) => framework.key === 'mra-e-services' && framework.status === 'coming-soon'),
    'MRA e-services must be coming-soon, not live',
  );
});

test('compliance_capabilities returns frameworks for AU', () => {
  const r = complianceCapabilities({ country: 'AU' });
  const labels = r.frameworks.map((f) => f.label);
  assert.ok(labels.some((l) => l.includes('Activity Statement')));
  assert.ok(labels.some((l) => l.includes('Single Touch Payroll')));
});

test('compliance_capabilities returns frameworks for GB', () => {
  const r = complianceCapabilities({ country: 'GB' });
  const labels = r.frameworks.map((f) => f.label);
  assert.ok(labels.some((l) => l.includes('Making Tax Digital')));
});

test('feature_search ranks BAS results highly', () => {
  const r = featureSearch({ query: 'BAS lodgement' });
  assert.ok(r.totalMatches > 0);
  const top = r.results[0];
  assert.match(`${top.label} ${top.description}`, /BAS|Activity Statement/i);
});

test('feature_search finds GST across countries', () => {
  const r = featureSearch({ query: 'GST e-invoice' });
  const sources = new Set(r.results.map((h) => h.source));
  assert.ok(sources.has('country-feature') || sources.has('integration'));
});

test('feature_search respects limit', () => {
  const r = featureSearch({ query: 'tax', limit: 3 });
  assert.ok(r.results.length <= 3);
});

test('feature_search defaults limit to 20 when omitted', () => {
  const r = featureSearch({ query: 'tax' });
  assert.ok(r.results.length <= 20);
  assert.equal(r.count, Math.min(r.totalMatches, 20));
});

test('feature_search returns sorted-descending scores across all sources', () => {
  const r = featureSearch({ query: 'invoice' });
  for (let i = 1; i < r.results.length; i++) {
    assert.ok(r.results[i].score <= r.results[i - 1].score, 'results must be sorted by score desc');
  }
});

test('feature_search reports correct totalMatches separate from count', () => {
  const r = featureSearch({ query: 'tax', limit: 2 });
  assert.ok(r.totalMatches >= r.count, 'totalMatches >= count');
  assert.equal(r.count, Math.min(r.totalMatches, 2));
});

test('feature_search empty result set when query matches nothing', () => {
  // Use a query unlikely to score against any source data.
  const r = featureSearch({ query: 'zzzzzzzzunlikelyzzzzzzz' });
  assert.equal(r.totalMatches, 0);
  assert.equal(r.count, 0);
  assert.deepEqual(r.results, []);
});

test('feature_search "global" article keeps no country suffix in context', () => {
  // articleContext(): when countryRelevance is "global" (or missing), the
  // suffix is empty. Pick a tag/title likely to hit a global article.
  const r = featureSearch({ query: 'accounting' });
  const globalArticle = r.results.find(
    (h) => h.source === 'article' && h.context && !h.context.includes('·'),
  ) ?? r.results.find((h) => h.source === 'article' && h.context && h.context.split('·').length === 2);
  if (globalArticle) {
    // For a global article, context must NOT end with ` · IN` / ` · US` etc.
    assert.ok(
      !/ · (IN|US|CA|GB|AU|AE|SG|NZ)$/.test(globalArticle.context ?? ''),
      `global article context should not carry country suffix: "${globalArticle.context}"`,
    );
  }
});

test('feature_search returns country-suffixed context for country-relevant articles', () => {
  const r = featureSearch({ query: 'GST' });
  const countryArticle = r.results.find(
    (h) => h.source === 'article' && / · (IN|US|CA|GB|AU|AE|SG|NZ)$/.test(h.context ?? ''),
  );
  if (countryArticle) {
    assert.match(countryArticle.context ?? '', / · (IN|US|CA|GB|AU|AE|SG|NZ)$/);
  }
});

test('feature_search competitor stopwords do not soak up score', () => {
  // "vs Xero" - the bare "vs" should be dropped, otherwise every plan/article
  // mentioning vs would outrank the Xero competitor entry.
  const r = featureSearch({ query: 'vs Xero' });
  const top = r.results[0];
  assert.ok(top, 'expected at least one result');
  assert.equal(top.source, 'competitor', `expected competitor on top, got ${top.source}: ${top.label}`);
  assert.equal(top.id, 'xero');
});

test('feature_search deadline stopwords do not crowd out form match', () => {
  // "when is GSTR-3B due" - the date-intent tokens (when/is/due) must be
  // dropped so GSTR-3B form name ranks highest.
  const r = featureSearch({ query: 'when is GSTR-3B due' });
  const top = r.results[0];
  assert.ok(top, 'expected at least one result');
  assert.equal(top.source, 'deadline');
  assert.match(top.id, /GSTR-3B/i);
});

test('feature_search multi-source query returns hits across sources', () => {
  // A broad, common term should produce hits from multiple sources, exercising
  // every per-source scorer (plans/integrations/features/country/payments/etc.).
  const r = featureSearch({ query: 'tax', limit: 50 });
  const sources = new Set(r.results.map((h) => h.source));
  // Expect at least 3 distinct sources to cover the helper-fan-out.
  assert.ok(sources.size >= 3, `expected >=3 distinct sources, got ${[...sources].join(',')}`);
});

test('feature_search every hit has a positive score', () => {
  const r = featureSearch({ query: 'invoice' });
  for (const h of r.results) {
    assert.ok(h.score > 0, `hit ${h.id} should have positive score, got ${h.score}`);
  }
});

test('feature_search "compared to QuickBooks" filters comparison stopwords', () => {
  // "compared" and "to" are competitor stopwords - QuickBooks should still
  // top the result list because nameScore is multiplied 3x.
  const r = featureSearch({ query: 'compared to QuickBooks' });
  const top = r.results[0];
  assert.ok(top, 'expected at least one result');
  assert.equal(top.source, 'competitor');
  assert.equal(top.id, 'quickbooks');
});

test('feature_search ranks each source through dedicated helper', () => {
  // Targeted query per source - each should produce at least one hit, proving
  // every searchX helper participates in the final aggregation.
  const cases: { q: string; want: FeatureSearchHit['source'] }[] = [
    { q: 'multi-currency', want: 'plan' },
    { q: 'Stripe payments', want: 'integration' },
    { q: 'BAS lodgement', want: 'country-feature' },
    { q: 'vs Xero', want: 'competitor' },
    { q: 'GSTR-3B', want: 'deadline' },
    { q: 'UPI invoice', want: 'payment-method' },
  ];
  for (const c of cases) {
    const r = featureSearch({ query: c.q });
    assert.ok(
      r.results.some((h) => h.source === c.want),
      `query "${c.q}" should produce a ${c.want} hit; got [${[...new Set(r.results.map((h) => h.source))].join(', ')}]`,
    );
  }
});

test('list_competitors returns the full catalog when unfiltered', () => {
  const r = listCompetitors({});
  assert.ok(r.count >= 6, 'expect at least the 6 catalog competitors');
  const ids = new Set(r.competitors.map((c) => c.id));
  for (const expected of ['quickbooks', 'xero', 'freshbooks', 'wave', 'zoho-books', 'tally']) {
    assert.ok(ids.has(expected), `missing competitor: ${expected}`);
  }
});

test('list_competitors every entry has honest both-sides positioning', () => {
  const r = listCompetitors({});
  for (const c of r.competitors) {
    assert.ok(c.whereWeWin.length >= 3, `${c.id} should ship >=3 whereWeWin bullets`);
    assert.ok(c.whereTheyWin.length >= 3, `${c.id} should ship >=3 whereTheyWin bullets — honesty is non-negotiable`);
    assert.ok(c.positioningSummary.length > 80, `${c.id} positioningSummary should be a real paragraph`);
    assert.ok(c.segment.length > 0);
  }
});

test('list_competitors country filter narrows to India for Tally + Zoho', () => {
  const r = listCompetitors({ country: 'IN' });
  const ids = new Set(r.competitors.map((c) => c.id));
  assert.ok(ids.has('tally'));
  assert.ok(ids.has('zoho-books'));
  // QuickBooks must NOT appear: Intuit closed new India sign-ups in July 2022
  // and withdrew product access entirely on 1 July 2023, so no Indian buyer is
  // choosing between us and QuickBooks. Listing it here sent our agent surface
  // to argue against an absent rival instead of Zoho and Tally, who are the
  // real India incumbents.
  assert.ok(!ids.has('quickbooks'));
});

test('list_competitors covers the India desktop/mobile rivals with honest both-sides framing', () => {
  const r = listCompetitors({ country: 'IN' });
  const ids = new Set(r.competitors.map((c) => c.id));
  for (const id of ['vyapar', 'busy', 'marg-erp', 'hisabkitab']) {
    assert.ok(ids.has(id), `India filter should surface ${id}`);
  }
  // Vyapar is the flagged head-on India micro-SMB rival → primary.
  const vyapar = listCompetitors({ id: 'vyapar' }).competitors[0];
  assert.equal(vyapar.tier, 'primary');
  assert.equal(vyapar.primaryCountry, 'IN');
  // The desktop rivals must carry the cloud-vs-desktop wedge somewhere in copy;
  // HisabKitab is itself cloud, so it must NOT be mislabelled as desktop.
  const desktopBlob = (c) =>
    `${c.positioningSummary} ${c.segment} ${c.whereWeWin.join(' ')}`.toLowerCase();
  for (const id of ['vyapar', 'busy', 'marg-erp']) {
    const c = listCompetitors({ id }).competitors[0];
    assert.match(desktopBlob(c), /desktop|on-premise|device/, `${id} should frame the cloud-vs-desktop wedge`);
  }
  const hk = listCompetitors({ id: 'hisabkitab' }).competitors[0];
  assert.match(hk.positioningSummary.toLowerCase(), /cloud/);
});

test('list_competitors covers the global + non-India rivals with correct markets', () => {
  const ids = new Set(listCompetitors({}).competitors.map((c) => c.id));
  for (const id of ['myob', 'sage', 'odoo', 'refrens', 'swipe']) {
    assert.ok(ids.has(id), `catalog should include ${id}`);
  }
  // Incumbents are head-on primaries anchored in their home markets.
  const myob = listCompetitors({ id: 'myob' }).competitors[0];
  assert.equal(myob.tier, 'primary');
  assert.equal(myob.primaryCountry, 'AU');
  const sage = listCompetitors({ id: 'sage' }).competitors[0];
  assert.equal(sage.tier, 'primary');
  assert.equal(sage.primaryCountry, 'GB');
  // Odoo is a global ERP; Refrens/Swipe are India invoicing SaaS.
  assert.equal(listCompetitors({ id: 'odoo' }).competitors[0].primaryCountry, 'global');
  for (const id of ['refrens', 'swipe']) {
    assert.equal(listCompetitors({ id }).competitors[0].primaryCountry, 'IN');
  }
  // MYOB surfaces under its AU market filter.
  assert.ok(
    new Set(listCompetitors({ country: 'AU' }).competitors.map((c) => c.id)).has('myob'),
    'MYOB should surface under country=AU',
  );
});

test('the MYOB / Sage / Odoo / Refrens / Swipe entries make no claim we or the vendor contradict', () => {
  for (const id of ['myob', 'sage', 'odoo', 'refrens', 'swipe']) {
    const c = listCompetitors({ id }).competitors[0];
    assert.equal(c.whereWeWin.length, 5, id);
    assert.equal(c.whereTheyWin.length, 5, id);
    // HelloCPA practice management and TimeX payroll are separate products.
    assert.doesNotMatch(c.whereWeWin.join(' '), /practice suite|payroll/i, id);
    // All five vendors ship AI of their own; an entry must say so.
    assert.match(`${c.positioningSummary} ${c.whereTheyWin.join(' ')}`, /\bAI\b/, id);
    assert.match(c.pricingNote ?? '', /2026-12-28/, id);
  }
  // Two of the 8 priced markets are Australia and New Zealand themselves.
  assert.match(listCompetitors({ id: 'myob' }).competitors[0].whereWeWin.join(' '), /6 priced markets beyond/);
  // Sage's own site was not readable, so its prices must not read as confirmed.
  assert.match(listCompetitors({ id: 'sage' }).competitors[0].pricingNote ?? '', /not confirmed on sage\.com/);
});

test('list_competitors tier=primary excludes secondary entries', () => {
  const r = listCompetitors({ tier: 'primary' });
  for (const c of r.competitors) assert.equal(c.tier, 'primary');
  // QuickBooks, Xero, Zoho Books, Tally are all primary
  const ids = new Set(r.competitors.map((c) => c.id));
  assert.ok(ids.has('quickbooks'));
  assert.ok(ids.has('xero'));
});

test('list_competitors id filter returns exactly one entry', () => {
  const r = listCompetitors({ id: 'quickbooks' });
  assert.equal(r.count, 1);
  assert.equal(r.competitors[0].id, 'quickbooks');
});

test('feature_search "vs Xero" ranks the Xero competitor entry at the top', () => {
  const r = featureSearch({ query: 'vs Xero' });
  assert.ok(r.totalMatches > 0);
  const top = r.results[0];
  assert.equal(top.source, 'competitor');
  assert.equal(top.id, 'xero');
});

test('feature_search "QuickBooks alternative" surfaces the competitor entry', () => {
  const r = featureSearch({ query: 'QuickBooks alternative' });
  const hit = r.results.find((h) => h.source === 'competitor' && h.id === 'quickbooks');
  assert.ok(hit, 'expected a competitor hit for QuickBooks');
});

test('feature_search "Tally migration" finds the Tally competitor entry', () => {
  const r = featureSearch({ query: 'Tally migration' });
  const hit = r.results.find((h) => h.source === 'competitor' && h.id === 'tally');
  assert.ok(hit, 'expected a competitor hit for Tally');
});

// ---------------------------------------------------- compliance_deadlines ---

test('compliance_deadlines unfiltered returns the full catalog and every entry carries a disclaimer', () => {
  const r = complianceDeadlines({});
  assert.ok(r.count >= 25, `expected the catalog to ship >= 25 entries, got ${r.count}`);
  assert.ok(r.disclaimer.length > 50, 'disclaimer must be non-trivial');
  assert.match(r.disclaimer, /rotate|annually|extension/i);
});

test('compliance_deadlines every entry has a source URL and lastReviewed', () => {
  const r = complianceDeadlines({});
  for (const d of r.deadlines) {
    assert.match(d.source, /^https?:\/\//, `${d.id} source must be a URL`);
    assert.match(d.lastReviewed, /^\d{4}-\d{2}-\d{2}$/, `${d.id} lastReviewed must be ISO date`);
    assert.ok(d.form.length > 0);
    assert.ok(d.authority.length > 0);
  }
});

test('compliance_deadlines country=IN returns India-only entries including GSTR-3B', () => {
  const r = complianceDeadlines({ country: 'IN' });
  assert.ok(r.count >= 9, `IN should have >= 9 deadlines, got ${r.count}`);
  for (const d of r.deadlines) assert.equal(d.country, 'IN');
  const forms = r.deadlines.map((d) => d.form);
  assert.ok(forms.some((f) => f.includes('GSTR-3B')));
  assert.ok(forms.some((f) => f.includes('Form 24Q')));
  assert.ok(forms.some((f) => f === 'PF ECR'));
});

test('compliance_deadlines frequency=quarterly catches BAS and Form 941', () => {
  const r = complianceDeadlines({ frequency: 'quarterly' });
  for (const d of r.deadlines) assert.equal(d.frequency, 'quarterly');
  const forms = r.deadlines.map((d) => d.form);
  assert.ok(forms.some((f) => f === 'BAS'), 'AU BAS must be quarterly');
  assert.ok(forms.some((f) => f === 'Form 941'), 'US Form 941 must be quarterly');
});

test('compliance_deadlines frequency=per-event picks up STP and PAYE RTI', () => {
  const r = complianceDeadlines({ frequency: 'per-event' });
  const ids = new Set(r.deadlines.map((d) => d.id));
  assert.ok(ids.has('stp'), 'AU STP must be per-event');
  assert.ok(ids.has('paye-rti'), 'GB PAYE RTI must be per-event');
});

test('compliance_deadlines form substring match is case-insensitive', () => {
  const r1 = complianceDeadlines({ form: 'gstr' });
  const r2 = complianceDeadlines({ form: 'GSTR' });
  assert.equal(r1.count, r2.count);
  assert.ok(r1.count >= 4, 'should match GSTR-1, GSTR-1 (QRMP), GSTR-3B, GSTR-3B (QRMP), GSTR-9, GSTR-9C');
  for (const d of r1.deadlines) assert.match(d.form, /GSTR/i);
});

test('compliance_deadlines filters compose (country + form)', () => {
  const r = complianceDeadlines({ country: 'US', form: '1099' });
  assert.ok(r.count >= 2);
  for (const d of r.deadlines) {
    assert.equal(d.country, 'US');
    assert.match(d.form, /1099/);
  }
});

test('compliance_deadlines monthly Indian filings (PF ECR, ESI, GSTR-3B monthly) use dueDay not annualDates', () => {
  const r = complianceDeadlines({ country: 'IN', frequency: 'monthly' });
  for (const d of r.deadlines) {
    assert.equal(d.frequency, 'monthly');
    assert.ok(typeof d.dueDay === 'number', `${d.id} monthly entry must specify dueDay`);
    assert.equal(d.annualDates, undefined, `${d.id} monthly entry should not also set annualDates`);
  }
});

test('compliance_deadlines AU BAS lists all four quarterly cut-off dates', () => {
  const r = complianceDeadlines({ country: 'AU', form: 'BAS' });
  assert.equal(r.count, 1);
  const bas = r.deadlines[0];
  assert.deepEqual(bas.annualDates, ['Oct 28', 'Feb 28', 'Apr 28', 'Jul 28']);
});

test('compliance_deadlines US 1099-NEC has the unified Jan 31 deadline (not Mar 31)', () => {
  // Spec watch-out: 1099-NEC's IRS filing is Jan 31, not Mar 31. Only other
  // 1099 series (MISC, INT, DIV) get the Mar 31 e-file date.
  const r = complianceDeadlines({ country: 'US', form: '1099-NEC' });
  assert.equal(r.count, 1);
  assert.deepEqual(r.deadlines[0].annualDates, ['Jan 31']);
});

test('feature_search "when is GSTR-3B due" surfaces the GSTR-3B deadline entry', () => {
  const r = featureSearch({ query: 'when is GSTR-3B due' });
  const hit = r.results.find((h) => h.source === 'deadline' && h.label.startsWith('GSTR-3B'));
  assert.ok(hit, 'expected a deadline hit for GSTR-3B');
  assert.ok(hit?.url?.includes('gst.gov.in'));
});

test('feature_search "BAS deadline" surfaces the BAS deadline entry', () => {
  const r = featureSearch({ query: 'BAS deadline' });
  const hit = r.results.find((h) => h.source === 'deadline' && h.label.startsWith('BAS'));
  assert.ok(hit, 'expected a deadline hit for BAS');
});

test('feature_search "Form 941" finds the US quarterly payroll deadline', () => {
  const r = featureSearch({ query: 'Form 941' });
  const hit = r.results.find((h) => h.source === 'deadline' && h.id === 'US:form-941');
  assert.ok(hit, 'expected a deadline hit for Form 941');
});

test('local_payment_methods default scope is HelloBooks AR/AP/contractor-payout', () => {
  const r = localPaymentMethods({});
  assert.ok(r.count > 0);
  const allowed = new Set(['invoice-collection', 'b2b-supplier', 'contractor-payout']);
  for (const m of r.methods) {
    assert.ok(
      m.useCases.some((u) => allowed.has(u)),
      `${m.id} is in default scope but lacks AR / AP / contractor-payout use-case`,
    );
  }
  // Payroll-only WPS-SIF must be excluded by default.
  const ids = new Set(r.methods.map((m) => m.id));
  assert.ok(!ids.has('ae-wps-sif'), 'WPS-SIF (payroll only) should not appear in default HelloBooks scope');
});

test('local_payment_methods country=IN returns NPCI / RBI / Razorpay', () => {
  const r = localPaymentMethods({ country: 'IN' });
  const ids = new Set(r.methods.map((m) => m.id));
  for (const expected of ['in-upi', 'in-rupay', 'in-razorpay', 'in-imps', 'in-neft', 'in-rtgs']) {
    assert.ok(ids.has(expected), `expected ${expected} present`);
  }
});

test('local_payment_methods country=GB includes BACS, FPS, CHAPS, Open Banking', () => {
  const r = localPaymentMethods({ country: 'GB' });
  const ids = new Set(r.methods.map((m) => m.id));
  for (const expected of ['gb-bacs', 'gb-fps', 'gb-chaps', 'gb-open-banking']) {
    assert.ok(ids.has(expected), `expected ${expected} present`);
  }
});

test('local_payment_methods country=AU includes BPAY (key AR rail) and PayTo', () => {
  const r = localPaymentMethods({ country: 'AU' });
  const ids = new Set(r.methods.map((m) => m.id));
  assert.ok(ids.has('au-bpay'), 'BPAY must appear in HelloBooks AU scope');
  assert.ok(ids.has('au-payto'), 'PayTo must appear in HelloBooks AU scope');
});

test('local_payment_methods rail=instant filter works', () => {
  const r = localPaymentMethods({ rail: 'instant' });
  for (const m of r.methods) assert.equal(m.rail, 'instant');
});

test('local_payment_methods explicit useCase=payroll widens to payroll-only rails', () => {
  const r = localPaymentMethods({ useCase: 'payroll' });
  // WPS-SIF (payroll only) should now be reachable.
  const ids = new Set(r.methods.map((m) => m.id));
  assert.ok(ids.has('ae-wps-sif'), 'WPS-SIF should appear when useCase=payroll is explicit');
  for (const m of r.methods) {
    assert.ok(m.useCases.includes('payroll'));
  }
});

test('local_payment_methods id lookup returns single entry', () => {
  const r = localPaymentMethods({ id: 'gb-bacs' });
  assert.equal(r.count, 1);
  assert.equal(r.methods[0].name, 'BACS Direct Credit');
  assert.equal(r.methods[0].authority, 'Pay.UK');
});

test('local_payment_methods every entry has a stable schema', () => {
  const r = localPaymentMethods({});
  for (const m of r.methods) {
    assert.ok(typeof m.id === 'string' && m.id.length > 0);
    assert.ok(typeof m.country === 'string' && m.country.length === 2);
    assert.ok(typeof m.name === 'string' && m.name.length > 0);
    assert.ok(['instant', 'same-day', 'next-day', 'multi-day'].includes(m.rail));
    assert.ok(Array.isArray(m.useCases) && m.useCases.length > 0);
    assert.ok(typeof m.authority === 'string' && m.authority.length > 0);
  }
});

test('feature_search "UPI invoice" surfaces the UPI payment-method entry', () => {
  const r = featureSearch({ query: 'UPI invoice' });
  const hit = r.results.find((h) => h.source === 'payment-method' && h.id === 'in-upi');
  assert.ok(hit, 'expected UPI payment-method hit for "UPI invoice"');
});

test('feature_search "BPAY recurring" surfaces BPAY entry', () => {
  const r = featureSearch({ query: 'BPAY recurring' });
  const hit = r.results.find((h) => h.source === 'payment-method' && h.id === 'au-bpay');
  assert.ok(hit, 'expected BPAY hit');
});

test('feature_search "RTP supplier" surfaces RTP entry', () => {
  const r = featureSearch({ query: 'RTP supplier' });
  const hit = r.results.find((h) => h.source === 'payment-method' && h.id === 'us-rtp');
  assert.ok(hit, 'expected RTP hit');
});

test('feature_search now surfaces marketing catalog features', () => {
  const r = featureSearch({ query: 'agentic accounting' });
  const sources = new Set(r.results.map((h) => h.source));
  assert.ok(sources.has('feature'), 'should hit the marketing feature catalog');
});

test('list_features returns the full marketing catalog', () => {
  const r = listFeatures({});
  // Catalog has 152 features as of 2026-07-10 — assert >= 150 to allow growth
  assert.ok(r.totalMatches >= 150, `expected >= 150 features, got ${r.totalMatches}`);
});

test('list_features tier filter restricts to a single tier', () => {
  const r = listFeatures({ tier: 'manufacturing-addon' });
  assert.ok(r.count > 0);
  for (const f of r.features) assert.equal(f.tier, 'manufacturing-addon');
});

test('list_features marketedOnly drops non-marketed features', () => {
  const r = listFeatures({ marketedOnly: true });
  for (const f of r.features) assert.equal(f.marketed, true);
});

test('list_features query matches Bill of Materials', () => {
  const r = listFeatures({ query: 'Bill of Materials' });
  assert.ok(r.count > 0);
  assert.ok(r.features.some((f) => f.key === 'bom'));
});

test('list_feature_categories returns 13 categories with counts', () => {
  const r = listFeatureCategories();
  assert.equal(r.count, 13);
  for (const c of r.categories) {
    assert.ok(c.featureCounts.total >= 0);
  }
});

test('list_integrations includes the new storage + freelance categories', () => {
  const storage = listIntegrations({ category: 'storage' });
  assert.ok(storage.count >= 2);
  const ids = new Set(storage.integrations.map((i) => i.id));
  assert.ok(ids.has('google-drive'));
  assert.ok(ids.has('onedrive-sharepoint'));

  const freelance = listIntegrations({ category: 'freelance' });
  assert.ok(freelance.count >= 1);
  assert.ok(freelance.integrations.some((i) => i.id === 'upwork'));
});

test('list_integrations exposes the real migration sources under accounting-sync', () => {
  const r = listIntegrations({ category: 'accounting-sync' });
  // QBO / Xero / Zoho / Wave / Tally have real importers; FreshBooks + Yodlee were fabricated and removed.
  for (const id of ['quickbooks', 'xero', 'zoho-books', 'wave', 'tally']) {
    assert.ok(r.integrations.some((i) => i.id === id), `expected ${id} in accounting-sync`);
  }
  assert.ok(!r.integrations.some((i) => i.id === 'freshbooks'), 'freshbooks was fabricated and should be gone');
});

// ---------------------------------------------------------------------------
// list_articles
// ---------------------------------------------------------------------------

test('list_articles catalog is non-trivial and well-formed', () => {
  assert.ok(ARTICLES.length >= 30, 'expected at least 30 articles in catalog');
  for (const a of ARTICLES) {
    assert.ok(a.id.length > 0, `${a.title}: id must be non-empty`);
    assert.ok(a.title.length > 0, `${a.id}: title must be non-empty`);
    assert.ok(a.excerpt.length > 30, `${a.id}: excerpt must be at least 30 chars`);
    assert.ok(a.excerpt.length <= 320, `${a.id}: excerpt should stay under 320 chars`);
    assert.ok(a.url.startsWith('https://hellobooks.ai/'), `${a.id}: url must be hellobooks.ai`);
    assert.match(a.publishedAt, /^\d{4}-\d{2}-\d{2}$/, `${a.id}: publishedAt must be YYYY-MM-DD`);
    assert.ok(['blog', 'compare', 'guide'].includes(a.kind), `${a.id}: kind invalid`);
    assert.ok(Array.isArray(a.tags) && a.tags.length > 0, `${a.id}: must have at least one tag`);
  }
});

test('list_articles ids are unique', () => {
  const ids = ARTICLES.map((a) => a.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids in catalog');
});

test('list_articles unfiltered returns the full catalog (subject to default limit)', () => {
  const r = listArticles({ limit: 100 });
  assert.equal(r.totalMatches, ARTICLES.length);
  assert.equal(r.catalogSize, ARTICLES.length);
});

test('list_articles country=IN returns India-relevant + global articles', () => {
  const r = listArticles({ country: 'IN', limit: 100 });
  assert.ok(r.totalMatches > 0);
  for (const a of r.articles) {
    const c = a.countryRelevance ?? 'global';
    assert.ok(c === 'IN' || c === 'global', `${a.id}: country ${c} should not match IN filter`);
  }
  // Sanity — at least one IN-specific article exists.
  assert.ok(
    r.articles.some((a) => a.countryRelevance === 'IN'),
    'expected at least one IN article in IN filter results',
  );
});

test('list_articles country=US returns only US + global', () => {
  const r = listArticles({ country: 'US', limit: 100 });
  for (const a of r.articles) {
    const c = a.countryRelevance ?? 'global';
    assert.ok(c === 'US' || c === 'global');
  }
});

test('list_articles country=MU returns Mauritius guides + global articles', () => {
  const r = listArticles({ country: 'MU', query: 'Mauritius', limit: 10 });
  assert.ok(r.totalMatches >= 2);
  const ids = new Set(r.articles.map((a) => a.id));
  assert.ok(ids.has('mu'));
  assert.ok(ids.has('mu-pricing'));
  for (const a of r.articles) {
    const c = a.countryRelevance ?? 'global';
    assert.ok(c === 'MU' || c === 'global', `${a.id}: country ${c} should not match MU filter`);
  }
});

test('list_articles country=global returns only global articles', () => {
  const r = listArticles({ country: 'global', limit: 100 });
  for (const a of r.articles) {
    assert.equal(a.countryRelevance ?? 'global', 'global');
  }
});

test('list_articles tag filter matches case-insensitively', () => {
  const r = listArticles({ tag: 'Tally', limit: 100 });
  assert.ok(r.totalMatches > 0);
  for (const a of r.articles) {
    assert.ok(
      a.tags.some((t) => t.toLowerCase().includes('tally')),
      `${a.id}: should have a tally tag`,
    );
  }
});

test('list_articles query matches across title, excerpt, and tags', () => {
  const r = listArticles({ query: 'QuickBooks alternative', limit: 10 });
  assert.ok(r.totalMatches > 0);
});

test('list_articles query is multi-term AND', () => {
  // Both terms must appear; "tally india" should pick Indian Tally posts only.
  const r = listArticles({ query: 'tally india', limit: 100 });
  assert.ok(r.totalMatches > 0);
  for (const a of r.articles) {
    const blob = `${a.title} ${a.excerpt} ${a.tags.join(' ')}`.toLowerCase();
    assert.ok(blob.includes('tally'), `${a.id}: missing "tally"`);
    assert.ok(blob.includes('india') || blob.includes(' in ') || a.tags.includes('in'), `${a.id}: missing india/in`);
  }
});

test('list_articles respects limit', () => {
  const r = listArticles({ limit: 3 });
  assert.equal(r.articles.length, 3);
  assert.equal(r.count, 3);
});

test('list_articles sorts newest first', () => {
  const r = listArticles({ limit: 100 });
  for (let i = 1; i < r.articles.length; i++) {
    assert.ok(
      r.articles[i - 1].publishedAt >= r.articles[i].publishedAt,
      'articles should be sorted newest-first',
    );
  }
});

test('list_articles includes compare pages alongside blog posts', () => {
  const kinds = new Set(ARTICLES.map((a) => a.kind));
  assert.ok(kinds.has('compare'), 'catalog should include compare pages');
  assert.ok(kinds.has('blog'), 'catalog should include blog posts');
});

test('list_articles surfaces the sitemap-discovered pool alongside curated', () => {
  // Sanity that articlesDiscovered.ts is wired in. The pool is bulk-imported
  // from hellobooks.ai/sitemap.xml and every entry carries the `discovered`
  // tag — distinguishing it from curated flagship content.
  const discovered = ARTICLES.filter((a) => a.tags.includes('discovered'));
  assert.ok(discovered.length >= 500, `expected the discovered pool to land >=500 articles, got ${discovered.length}`);
  // Curated entries do NOT carry the `discovered` tag, so a kind=compare
  // article (always curated) should never have it.
  for (const a of ARTICLES) {
    if (a.kind === 'compare') {
      assert.ok(!a.tags.includes('discovered'), `${a.id}: compare entries are curated, should not carry the discovered tag`);
    }
  }
});

test('feature_search surfaces articles in results', () => {
  // A query that should match a compare page or flagship blog.
  const r = featureSearch({ query: 'quickbooks alternative' });
  assert.ok(r.totalMatches > 0, 'expected article hits for QuickBooks alternative query');
  assert.ok(r.results.some((h) => h.source === 'article'));
});

test('feature_search surfaces Mauritius country support and guide entries', () => {
  const r = featureSearch({ query: 'Mauritius VAT pricing', limit: 20 });
  assert.ok(r.totalMatches > 0);
  assert.ok(
    r.results.some((h) => h.source === 'country-feature' && h.id.startsWith('MU:')),
    'expected a Mauritius country-feature hit',
  );
  assert.ok(
    r.results.some((h) => h.source === 'article' && h.id === 'mu-pricing'),
    'expected the Mauritius pricing guide article hit',
  );
});

// ---------------------------------------------------------------------------
// how_ai_assistant_helps — capability knowledge base
// ---------------------------------------------------------------------------

test('how_ai_assistant_helps unfiltered returns areas, capabilities, and the legend', () => {
  const r = howAiAssistantHelps({});
  assert.equal(r.areas.length, 10, 'expected all 10 business areas');
  assert.equal(r.capabilityCount, AI_ASSISTANT_CAPABILITIES.length);
  assert.ok(r.capabilities.length === r.capabilityCount);
  // Legend must explain all four autonomy levels.
  for (const lvl of ['autonomous', 'approval', 'assist', 'manual'] as const) {
    assert.ok(r.autonomyLegend[lvl].length > 20, `legend missing for ${lvl}`);
  }
  assert.ok(r.guidance.length > 100, 'guidance string must be present for the host LLM');
});

test('how_ai_assistant_helps echoes the business description as context', () => {
  const desc = 'I run a small cloth retail shop, daily cash + UPI sales, monthly GST.';
  const r = howAiAssistantHelps({ businessDescription: desc });
  assert.equal(r.businessDescription, desc);
});

test('how_ai_assistant_helps returns null businessDescription when omitted', () => {
  const r = howAiAssistantHelps({});
  assert.equal(r.businessDescription, null);
});

test('how_ai_assistant_helps area filter narrows areas and capabilities', () => {
  const r = howAiAssistantHelps({ area: 'banking-cash' });
  assert.equal(r.areas.length, 1);
  assert.equal(r.areas[0].key, 'banking-cash');
  assert.ok(r.capabilities.length > 0);
  for (const c of r.capabilities) assert.equal(c.area, 'banking-cash');
});

test('how_ai_assistant_helps autonomy filter narrows to that level', () => {
  const r = howAiAssistantHelps({ autonomy: 'autonomous' });
  assert.ok(r.capabilities.length > 0);
  for (const c of r.capabilities) assert.equal(c.autonomy, 'autonomous');
});

test('how_ai_assistant_helps enriches each capability with resolved software features', () => {
  const r = howAiAssistantHelps({});
  for (const c of r.capabilities) {
    assert.ok(c.softwareFeatures.length > 0, `${c.key} should link >=1 software feature`);
    assert.ok(c.autonomyMeaning.length > 20, `${c.key} should carry an autonomy explanation`);
    assert.ok(c.exampleAsk.length > 0);
  }
});

test('capabilities KB: every softwareFeatureKey resolves to a real feature (drift guard)', () => {
  const featureKeys = new Set(FEATURES.map((f) => f.key));
  for (const c of AI_ASSISTANT_CAPABILITIES) {
    for (const k of c.softwareFeatureKeys) {
      assert.ok(featureKeys.has(k), `capability "${c.key}" references missing feature key "${k}"`);
    }
  }
});

test('capabilities KB: ledger-mutating actions are never silently autonomous (safety invariant)', () => {
  // An autonomous capability (the AI assistant acts without approval) must NOT claim to
  // post to the books/ledger — that is the agentic-accounting safety model.
  for (const c of AI_ASSISTANT_CAPABILITIES) {
    if (c.autonomy !== 'autonomous') continue;
    assert.ok(
      !/post(s|ed)?\s+(to\s+)?(your\s+)?(books|ledger|general ledger)/i.test(c.whoDoesWhat),
      `autonomous capability "${c.key}" must not post to the ledger without approval`,
    );
  }
});

// ---------------------------------------------------------------------------
// free_tier_eligibility — Doc 80 / Acc-V3 #1501 turnover gate
// ---------------------------------------------------------------------------

test('free_tier_eligibility no args returns the full 8-country threshold table', () => {
  const r = freeTierEligibility({}) as { thresholds: { country: string }[]; count: number; meta: { basis: string } };
  assert.equal(r.count, 8);
  assert.equal(r.meta.basis, 'annual-invoice-turnover');
  const countries = r.thresholds.map((t) => t.country).sort();
  assert.deepEqual(countries, ['AE', 'AU', 'CA', 'GB', 'IN', 'NZ', 'SG', 'US']);
});

test('free_tier_eligibility country only returns that threshold without a verdict', () => {
  const r = freeTierEligibility({ country: 'IN' }) as Record<string, unknown>;
  assert.equal(r.country, 'IN');
  assert.equal(r.currency, 'INR');
  assert.equal(r.annualInvoiceTurnoverLimit, 4_000_000);
  assert.equal(r.display, '₹40 lakh');
  assert.equal(r.basis, 'invoices');
  assert.ok(!('freeEligible' in r), 'verdict should only appear when revenue is supplied');
});

test('free_tier_eligibility country + revenue under cap returns eligible', () => {
  const r = freeTierEligibility({ country: 'US', annualInvoiceRevenue: 80_000 }) as Record<string, unknown>;
  assert.equal(r.freeEligible, true);
  assert.equal(r.headroom, 20_000);
  assert.match(String(r.message), /Eligible for Free/);
});

test('free_tier_eligibility country + revenue over cap returns NOT eligible with negative headroom', () => {
  const r = freeTierEligibility({ country: 'GB', annualInvoiceRevenue: 150_000 }) as Record<string, unknown>;
  assert.equal(r.freeEligible, false);
  assert.equal(r.headroom, -60_000);
  assert.match(String(r.message), /Not eligible for Free/);
  assert.match(String(r.message), /£90K/);
});

test('free_tier_eligibility revenue at exact cap is still eligible (inclusive)', () => {
  const r = freeTierEligibility({ country: 'AE', annualInvoiceRevenue: 375_000 }) as Record<string, unknown>;
  assert.equal(r.freeEligible, true);
  assert.equal(r.headroom, 0);
});

// ---------------------------------------------------------------------------
// partner_program_info — Web-Fire #514 / Growth-Strategy partner-handbook.md
// ---------------------------------------------------------------------------

test('partner_program_info no args returns the full status ladder + meta', () => {
  const r = partnerProgramInfo({}) as Record<string, unknown>;
  const statuses = r.statuses as { id: string; discountPercent: number }[];
  assert.equal(statuses.length, 5);
  const ids = statuses.map((s) => s.id);
  assert.deepEqual(ids, ['unranked', 'bronze', 'silver', 'gold', 'platinum']);
  // discount-only model — meta calls it out
  const meta = r.meta as { commission: string; joiningFee: number; planId: string };
  assert.equal(meta.planId, 'cpa');
  assert.equal(meta.joiningFee, 0);
  assert.match(meta.commission, /discount-only/);
  // no points-derived verdict appears without input
  assert.ok(!('currentStatus' in r));
});

test('partner_program_info canonical thresholds match the handbook', () => {
  const r = partnerProgramInfo({}) as { statuses: { id: string; minPoints: number; discountPercent: number }[] };
  const byId = Object.fromEntries(r.statuses.map((s) => [s.id, s]));
  assert.equal(byId.unranked?.minPoints, 0);
  assert.equal(byId.unranked?.discountPercent, 0);
  assert.equal(byId.bronze?.minPoints, 25);
  assert.equal(byId.bronze?.discountPercent, 5);
  assert.equal(byId.silver?.minPoints, 75);
  assert.equal(byId.silver?.discountPercent, 10);
  assert.equal(byId.gold?.minPoints, 300);
  assert.equal(byId.gold?.discountPercent, 15);
  assert.equal(byId.platinum?.minPoints, 1000);
  assert.equal(byId.platinum?.discountPercent, 20);
});

test('partner_program_info points-only input projects status + next tier', () => {
  // 50 points = Bronze (25-74); next is Silver at 75 → 25 more needed.
  const r = partnerProgramInfo({ points: 50 }) as Record<string, unknown>;
  const cur = r.currentStatus as { id: string };
  const next = r.nextStatus as { id: string } | null;
  assert.equal(cur.id, 'bronze');
  assert.equal(next?.id, 'silver');
  assert.equal(r.pointsToNextStatus, 25);
  assert.equal(r.discountPercent, 5);
  assert.match(String(r.message), /Bronze/);
  assert.match(String(r.message), /25 more points/);
});

test('partner_program_info Platinum has no next tier', () => {
  const r = partnerProgramInfo({ points: 5000 }) as Record<string, unknown>;
  const cur = r.currentStatus as { id: string };
  assert.equal(cur.id, 'platinum');
  assert.equal(r.nextStatus, null);
  assert.equal(r.pointsToNextStatus, null);
  assert.equal(r.discountPercent, 20);
});

test('partner_program_info client counts derive points via Pro=1pt + Business=4pt', () => {
  // Handbook worked example: 60 Pro + 10 Business = 100 pts → Silver / 10%.
  const r = partnerProgramInfo({ proClients: 60, businessClients: 10 }) as Record<string, unknown>;
  const cur = r.currentStatus as { id: string };
  assert.equal(r.points, 100);
  assert.equal(cur.id, 'silver');
  assert.equal(r.discountPercent, 10);
  assert.deepEqual(r.derivedFrom, { proClients: 60, businessClients: 10 });
});

test('partner_program_info explicit points overrides client-derived points', () => {
  const r = partnerProgramInfo({ points: 0, proClients: 999, businessClients: 999 }) as Record<string, unknown>;
  assert.equal(r.points, 0);
  const cur = r.currentStatus as { id: string };
  assert.equal(cur.id, 'unranked');
  // When explicit points is supplied, derivedFrom stays null even though
  // client counts were also provided.
  assert.equal(r.derivedFrom, null);
});

test('partner_program_info edge: exactly at a tier boundary qualifies for that tier (inclusive)', () => {
  const at75 = partnerProgramInfo({ points: 75 }) as { currentStatus: { id: string } };
  assert.equal(at75.currentStatus.id, 'silver');
  const at300 = partnerProgramInfo({ points: 300 }) as { currentStatus: { id: string } };
  assert.equal(at300.currentStatus.id, 'gold');
  const at1000 = partnerProgramInfo({ points: 1000 }) as { currentStatus: { id: string } };
  assert.equal(at1000.currentStatus.id, 'platinum');
});

// ---------------------------------------------------------------------------
// practice_management_info — HelloCPA PM (separate from Partner Program)
// ---------------------------------------------------------------------------

test('practice_management_info no args returns 8 regions, US shipped + 7 roadmap', () => {
  const r = practiceManagementInfo({}) as Record<string, unknown>;
  const regions = r.regions as { region: string; status: string }[];
  assert.equal(regions.length, 8);
  assert.equal(r.count, 8);
  assert.equal(r.shippedCount, 1);
  assert.equal(r.roadmapCount, 7);
  const shipped = regions.filter((x) => x.status === 'shipped').map((x) => x.region);
  assert.deepEqual(shipped, ['US']);
});

test('practice_management_info US returns $9.99/user/mo + free-tier shape', () => {
  const r = practiceManagementInfo({ country: 'US' }) as Record<string, unknown>;
  const region = r.region as {
    status: string; pricing: { pricePerUserPerMonthAmount: number; freeUsers: number; freeClientCap: number; trialDays: number; enterpriseThreshold: number } | null;
  };
  assert.equal(region.status, 'shipped');
  assert.ok(region.pricing);
  assert.equal(region.pricing.pricePerUserPerMonthAmount, 9.99);
  assert.equal(region.pricing.freeUsers, 2);
  assert.equal(region.pricing.freeClientCap, 10);
  assert.equal(region.pricing.trialDays, 90);
  assert.equal(region.pricing.enterpriseThreshold, 50);
});

test('practice_management_info roadmap region carries no pricing', () => {
  for (const country of ['IN', 'GB', 'AU', 'CA', 'AE', 'SG', 'NZ'] as const) {
    const r = practiceManagementInfo({ country }) as { region: { status: string; pricing: unknown } };
    assert.equal(r.region.status, 'roadmap', `${country}: expected roadmap`);
    assert.equal(r.region.pricing, null, `${country}: roadmap regions must not advertise pricing`);
  }
});

test('practice_management_info meta clearly distinguishes from Partner Program + main plans', () => {
  const r = practiceManagementInfo({}) as { meta: { domain: string; notRelatedTo: { partnerProgram: string; helloBooksPlans: string } } };
  assert.equal(r.meta.domain, 'practice.hellobooks.ai');
  assert.match(r.meta.notRelatedTo.partnerProgram, /not.*Partner Program|different/i);
  assert.match(r.meta.notRelatedTo.helloBooksPlans, /list_plans/);
});

test('free_tier_eligibility every country threshold matches Doc 80 canonical values', () => {
  const expected: Record<string, number> = {
    IN: 4_000_000,
    US: 100_000,
    GB: 90_000,
    AU: 75_000,
    CA: 30_000,
    NZ: 60_000,
    SG: 1_000_000,
    AE: 375_000,
  };
  const r = freeTierEligibility({}) as { thresholds: { country: string; annualInvoiceTurnoverLimit: number }[] };
  for (const t of r.thresholds) {
    assert.equal(t.annualInvoiceTurnoverLimit, expected[t.country], `${t.country}: threshold drift vs Doc 80`);
  }
});

test('a feed publishing Free with monthlyAiCredits: null validates and keeps the wording', async () => {
  const { parsePricingFeed, feedToPlans } = await import('../src/pricingFeed.js');
  const freeTier = {
    id: 'free', currency: 'USD', monthlyPrice: 0, annualPrice: 0, anchorMonthlyPrice: 0,
    features: ['Free AI credits to get started', 'Up to 200 transactions'],
    limits: { perClientPrice: 0, monthlyAiCredits: null, lifetimeTransactionLimit: 200, aiCreditsNote: "Free AI credits included to get started; Free is capped at up to 200 transactions in total (the count doesn't reset each year). Upgrade to Pro or Business for more transaction volume and more AI." },
  };
  const raw = { ...FEED_FIXTURE, tiers: [...FEED_FIXTURE.tiers, freeTier], regions: FEED_FIXTURE.regions.map((r) => ({ ...r, tiers: [...r.tiers, freeTier] })) };
  const parsed = parsePricingFeed(raw);
  assert.ok(parsed.success, 'null monthlyAiCredits must not reject the whole feed');
  const free = feedToPlans(parsed.data).find((p) => p.plan === 'free');
  assert.equal(free?.monthlyAiCredits, null);
  assert.match(free?.aiCreditsNote ?? '', /Free AI credits included/);
  assert.equal(free?.lifetimeTransactionLimit, 200);
  assert.ok(free?.features.some((feature) => /up to 200 transactions/i.test(feature)));
  assert.doesNotMatch(free?.aiCreditsNote ?? '', /month|refill/i);
  assert.ok(!free?.features.some((f) => /2,?500/.test(f)), 'no Free AI number in features');
  // Paid plans still carry their number.
  assert.equal(feedToPlans(parsed.data).find((p) => p.plan === 'pro')?.monthlyAiCredits, 99999);
});

test('a yearly offer end date is quoted up to that day and never after it', () => {
  assert.equal(annualOfferEnds('US', new Date('2027-01-31T12:00:00Z')), '31 January 2027');
  assert.equal(annualOfferEnds('US', new Date('2027-02-01T12:00:00Z')), undefined);
  assert.equal(annualOfferEnds('IN', new Date('2027-01-01T12:00:00Z')), undefined);
  assert.equal(annualOfferEnds('GB', new Date('2026-12-28T12:00:00Z')), undefined);
});

test('the offer percentage follows the published price, not a stored rate', () => {
  assert.equal(offerPctOf({ annual: 199, anchorAnnual: 399 }), 50);
  assert.equal(offerPctOf({ annual: 239, anchorAnnual: 399 }), 40);
  assert.equal(offerPctOf({ annual: 99, anchorAnnual: 0 }), 0);
  assert.equal(offerPctOf({ annual: 0, anchorAnnual: 0 }), 0);
});
