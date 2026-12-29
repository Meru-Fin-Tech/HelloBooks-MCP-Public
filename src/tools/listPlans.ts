import { z } from 'zod';
import { getPlans, getPricingMeta } from '../pricingFeed.js';
import {
  annualOfferEnds,
  COMPANY_LADDER_COUNTRY,
  offerPctOf,
  ANNUAL_DISCOUNT_LADDER,
  EXTRA_COMPANY_PRICES,
  EXTRA_COMPANY_PRICE_DEFAULT,
  INCLUDED_COMPANIES,
  type PlanPrice,
  type PlanType,
} from '../data/plans.js';
import {
  PRICED_COUNTRY_CODES,
  SUPPORTED_COUNTRY_CODES,
  getSupportedCountry,
  type PricedCountryCode,
  type SupportedCountryCode,
} from '../data/supportedCountries.js';

export const listPlansSchema = {
  country: z.enum(SUPPORTED_COUNTRY_CODES).optional()
    .describe('ISO country code. Filters prices to one country. Countries without local pricing return the USD/default list price with fallback metadata. Omit to return priced markets.'),
  plan: z.enum(['free', 'starter', 'pro', 'business', 'scale', 'cpa']).optional()
    .describe('Restrict the response to a single plan tier (`cpa` = free Partner Program). Countries without local pricing use the USD/default list price.'),
};

export interface ListPlansArgs {
  country?: SupportedCountryCode;
  plan?: PlanType;
}

const PRICED_COUNTRY_SET = new Set<string>(PRICED_COUNTRY_CODES);
const DEFAULT_PRICING_COUNTRY: PricedCountryCode = 'US';

function fallbackPrice(price: PlanPrice, country: SupportedCountryCode, localCurrency: string): PlanPrice {
  return {
    ...price,
    country,
    pricingCountry: DEFAULT_PRICING_COUNTRY,
    billingNote: `USD/default list price. Books and reports for ${country} use ${localCurrency}; subscription checkout bills this tier in ${price.currency}.`,
  };
}

function pricesForCountry(prices: PlanPrice[], country: SupportedCountryCode): PlanPrice[] {
  const exact = prices.filter((price) => price.country === country);
  if (exact.length > 0) return exact;

  if (PRICED_COUNTRY_SET.has(country)) return [];

  const supportedCountry = getSupportedCountry(country);
  const defaultPrice = prices.find((price) => price.country === DEFAULT_PRICING_COUNTRY);
  if (!supportedCountry || !defaultPrice) return [];

  return [fallbackPrice(defaultPrice, country, supportedCountry.currency)];
}

/**
 * The yearly offer and the company ladder, as facts an agent can quote.
 *
 * Shipped alongside the prices because the prices alone are misleading: the
 * `annual` figure is already discounted, so an agent that also applies the
 * headline percentage quotes a price nobody charges, and an agent that quotes
 * `anchorAnnual` quotes one nobody pays.
 */
function yearlyOfferFor(country?: SupportedCountryCode) {
  const extra = (country && EXTRA_COMPANY_PRICES[country as keyof typeof EXTRA_COMPANY_PRICES])
    || EXTRA_COMPANY_PRICE_DEFAULT;
  // The offer differs by market, so read it off the prices themselves. With no
  // country, describe the US (USD/default) list, as the extra price above does.
  const market = country ?? DEFAULT_PRICING_COUNTRY;
  const offers = getPlans().flatMap((p) => {
    const price = pricesForCountry(p.prices, market)[0];
    const pct = price ? offerPctOf(price) : 0;
    return pct > 0 ? [{ plan: p.plan, pct, pricingCountry: price.pricingCountry ?? price.country }] : [];
  });
  const pct = offers[0]?.pct ?? 0;
  const offerEnds = pct > 0 ? annualOfferEnds(offers[0].pricingCountry) : undefined;
  const pro = getPlans().find((p) => p.plan === 'pro');
  const ladderHere = market === COMPANY_LADDER_COUNTRY;
  return {
    market,
    pct,
    pctByMarket: Object.fromEntries((pro?.prices ?? []).map((p) => [p.country, offerPctOf(p)])),
    appliesTo: offers.map((o) => o.plan) as PlanType[],
    takenOff: 'anchorAnnual',
    excluded: {
      starter: 'Starter has no standing yearly discount. In India it earns one by adding a second company (see companyLadder).',
      scaleIn: 'Scale has no yearly offer in India: its year is priced at about twelve monthly payments.',
    },
    ...(offerEnds ? { offerEnds } : {}),
    note:
      `Each price row's \`annual\` is what checkout charges and is ALREADY net of the yearly offer (${pct}% in ${market}; ` +
      'the rate differs by market, see `pctByMarket`). `anchorAnnual` is the yearly list price it came off ' +
      '(0 = no offer on that tier in that market). ' +
      'Never apply the percentage to `annual`. Separately, "save X% by paying yearly" is `annual` against 12x `monthly` — ' +
      'that is a different, larger figure, it differs per rung, and it must not be relabelled as this offer.',
    companyLadder: {
      includedCompanies: INCLUDED_COMPANIES,
      scaleCompanies: 'unlimited',
      extraCompanyPrice: extra,
      deeperRates: ladderHere ? ANNUAL_DISCOUNT_LADDER : [],
      note:
        'One subscription covers one company (legal entity); each extra one is charged at extraCompanyPrice on top. ' +
        'Scale includes unlimited companies. In India only, extra companies also deepen the yearly offer: one extra earns ' +
        '30% (this is how Starter earns any discount) and two or more earn 38%, where it stops. ' +
        'Use `estimate_annual_cost` to price a company count.',
    },
  };
}

export function listPlans(args: ListPlansArgs) {
  let results = getPlans();
  if (args.plan) results = results.filter((p) => p.plan === args.plan);

  const requestedCountry = args.country ? getSupportedCountry(args.country) ?? null : null;
  const pricingFallback = requestedCountry && !PRICED_COUNTRY_SET.has(requestedCountry.iso)
    ? {
        requestedCountry: requestedCountry.iso,
        localCurrency: requestedCountry.currency,
        pricingCountry: DEFAULT_PRICING_COUNTRY,
        billingCurrency: 'USD',
        message:
          `${requestedCountry.name} is supported, but it does not have a separate local price table yet. ` +
          'The MCP returns the USD/default list price and labels each fallback row with pricingCountry=US.',
      }
    : null;

  if (args.country) {
    const c = args.country;
    results = results.map((p) => ({
      ...p,
      prices: pricesForCountry(p.prices, c),
    }));
  }

  return {
    plans: results,
    requestedCountry,
    pricingFallback,
    yearlyOffer: yearlyOfferFor(args.country),
    ...getPricingMeta(),
    source: 'https://hellobooks.ai/pricing',
    note: 'The 8 priced regions return price rows in the currency each is billed in, and since 9 December 2026 that is the local currency in every one of them: India in INR (excluding GST), the US in USD, Canada in CAD, the UK in GBP, Australia in AUD, the UAE in AED, Singapore in SGD and New Zealand in NZD. `monthly` is the monthly list price, and is 0 on a plan whose `annualOnly` is true — the India-only Invoicing rung — which means it has no monthly term, NOT that it is free. `annual` is what checkout charges for a year and is ALREADY net of the yearly offer, whose rate differs by market; `anchorAnnual` is the yearly list price it came off (0 = that tier is not discounted in that market) — see `yearlyOffer`, and do not discount `annual` again. Starter and Scale are sold in all 8 priced regions, India included since 2026-12-07; Invoicing (\u20b91,199/yr, billed yearly only) is sold in India and nowhere else, and sits off the Free-to-Scale ladder, so `compare_plans`, `recommend_plan` and `estimate_annual_cost` do not model it. One-time credit packs are charged in USD everywhere except the US and India, even where the plans bill locally. Supported countries without a separate price table return the USD/default list price with `pricingCountry=US`; local books still use that country currency. Taxes and further checkout discounts are not included. `dataSource` is "live-feed" when prices were fetched from hellobooks.ai/api/feed/pricing.json, or "static-fallback" when served from the baked catalog.',
  };
}
