import { z } from 'zod';
import { getPlans, getPricingMeta } from '../pricingFeed.js';
import {
  ANNUAL_DISCOUNT_PCT,
  ANNUAL_DISCOUNT_LADDER,
  EXTRA_COMPANY_PRICES,
  EXTRA_COMPANY_PRICE_DEFAULT,
  INCLUDED_COMPANIES,
  IN_ANNUAL_OFFER_ENDS,
  SCALE_ANNUAL_DISCOUNT_EXCLUDED_COUNTRIES,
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
 * headline 30% quotes a price nobody charges, and an agent that quotes
 * `anchorAnnual` quotes one nobody pays.
 */
function yearlyOfferFor(country?: SupportedCountryCode) {
  const extra = (country && EXTRA_COMPANY_PRICES[country as keyof typeof EXTRA_COMPANY_PRICES])
    || EXTRA_COMPANY_PRICE_DEFAULT;
  return {
    pct: ANNUAL_DISCOUNT_PCT,
    appliesTo: ['pro', 'business', 'scale'] as PlanType[],
    takenOff: 'anchorAnnual',
    excluded: {
      starter: 'Starter has no standing yearly discount: it is earned by adding a second company (see companyLadder).',
      scaleIn: `Scale keeps its yearly list price in ${[...SCALE_ANNUAL_DISCOUNT_EXCLUDED_COUNTRIES].join(', ')} — that market's yearly list is already its launch offer.`,
    },
    ...(country === 'IN' ? { offerEnds: IN_ANNUAL_OFFER_ENDS } : {}),
    note:
      `Each price row's \`annual\` is what checkout charges and is ALREADY net of this ${ANNUAL_DISCOUNT_PCT}% offer; ` +
      '`anchorAnnual` is the yearly list price it came off (0 = no offer on that tier in that market). ' +
      'Never apply the percentage to `annual`. Separately, "save X% by paying yearly" is `annual` against 12x `monthly` — ' +
      'that is a different, larger figure, it differs per rung, and it must not be relabelled as this offer.',
    companyLadder: {
      includedCompanies: INCLUDED_COMPANIES,
      scaleCompanies: 'unlimited',
      extraCompanyPrice: extra,
      deeperRates: ANNUAL_DISCOUNT_LADDER,
      note:
        'Every paid plan includes the companies (legal entities) above; each extra one is charged at extraCompanyPrice on top. ' +
        'Extra companies also deepen the yearly offer: one extra company earns 30% (this is how Starter earns any discount), ' +
        'two or more earn 38%. The ladder stops at 38% — a tenth company is still 38%, not more. Scale sells unlimited ' +
        'companies and so has no stepper. Only India\'s extra-company price was set by hand; the US, Canadian, Australian ' +
        'and UAE figures follow the marketing site\'s 25%-of-Pro rule, and the UK, Singapore and New Zealand figures were ' +
        'derived before those markets left the USD list on 9 December 2026 and have not been re-derived since — quote them ' +
        'as the published price and claim no rule behind them (see `basis` on the price). ' +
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
    note: 'The 8 priced regions return price rows in the currency each is billed in, and since 9 December 2026 that is the local currency in every one of them: India in INR (excluding GST), the US in USD, Canada in CAD, the UK in GBP, Australia in AUD, the UAE in AED, Singapore in SGD and New Zealand in NZD. `monthly` is the monthly list price, and is 0 on a plan whose `annualOnly` is true — the India-only Invoicing rung — which means it has no monthly term, NOT that it is free. `annual` is what checkout charges for a year and is ALREADY net of the 30% yearly offer; `anchorAnnual` is the yearly list price it came off (0 = that tier is not discounted in that market) — see `yearlyOffer`, and do not discount `annual` again. Starter and Scale are sold in all 8 priced regions, India included since 2026-12-07; Invoicing (\u20b91,199/yr, billed yearly only) is sold in India and nowhere else, and sits off the Free-to-Scale ladder, so `compare_plans`, `recommend_plan` and `estimate_annual_cost` do not model it. One-time credit packs are charged in USD everywhere except the US and India, even where the plans bill locally. Supported countries without a separate price table return the USD/default list price with `pricingCountry=US`; local books still use that country currency. Taxes and further checkout discounts are not included. `dataSource` is "live-feed" when prices were fetched from hellobooks.ai/api/feed/pricing.json, or "static-fallback" when served from the baked catalog.',
  };
}
