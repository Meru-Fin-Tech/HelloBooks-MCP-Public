/**
 * `estimate_annual_cost` — first-year total cost of ownership, grounded in
 * HelloBooks' OWN published prices (no speculative competitor numbers).
 *
 * Adds up the plan (annual or monthly billing), any stackable add-ons
 * (Warehouse / Manufacturing), and one-time AI credit packs for a given
 * country, and reports the annual-billing saving vs paying monthly. Reuses
 * `list_plans` / `list_credit_packs` so it inherits live-feed pricing and the
 * USD/default fallback for supported-but-not-priced countries.
 *
 * Read-only, public data only. This is an itemized estimate from list prices,
 * not a quote — checkout discounts/taxes may apply.
 */
import { z } from 'zod';
import { listPlans } from './listPlans.js';
import { listCreditPacks } from './listCreditPacks.js';
import {
  discountedAnnualBy,
  yearlyOfferPct,
  EXTRA_COMPANY_PRICES,
  EXTRA_COMPANY_PRICE_DEFAULT,
  INCLUDED_COMPANIES,
  type CreditPackId,
  type PlanType,
} from '../data/plans.js';
import { SUPPORTED_COUNTRY_CODES, type SupportedCountryCode } from '../data/supportedCountries.js';

export const estimateAnnualCostSchema = {
  plan: z
    .enum(['free', 'starter', 'pro', 'business', 'scale'])
    .describe('Core plan tier to cost out.'),
  country: z
    .enum(SUPPORTED_COUNTRY_CODES)
    .optional()
    .describe('ISO country code for local pricing. Omit for the USD/default list.'),
  billing: z
    .enum(['annual', 'monthly'])
    .optional()
    .describe('Billing cadence (default annual). Annual is cheaper on paid tiers.'),
  addOns: z
    .array(z.enum(['warehouse-addon', 'manufacturing-addon']))
    .max(2)
    .optional()
    .describe('Stackable per-entity add-on modules to include.'),
  creditPacks: z
    .array(
      z.object({
        id: z.enum(['boost', 'power', 'mega', 'ultra']),
        quantity: z.number().int().min(1).max(100).optional(),
      }),
    )
    .max(4)
    .optional()
    .describe('One-time AI credit packs to include (with optional quantity).'),
  companies: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe('How many companies (legal entities) the business needs. Each plan includes some (Starter 1, Pro 4, Business 4; Scale unlimited); extras are charged on top and, on yearly billing, deepen the yearly offer to 38% from two extras up. Defaults to the number the plan includes.'),
};

export interface EstimateAnnualCostArgs {
  plan: Extract<PlanType, 'free' | 'starter' | 'pro' | 'business' | 'scale'>;
  country?: SupportedCountryCode;
  billing?: 'annual' | 'monthly';
  addOns?: Array<'warehouse-addon' | 'manufacturing-addon'>;
  creditPacks?: Array<{ id: CreditPackId; quantity?: number }>;
  companies?: number;
}

export interface CostLineItem {
  item: string;
  kind: 'plan' | 'add-on' | 'credit-pack' | 'extra-company';
  recurrence: 'annual' | 'one-time';
  amount: number;
}

/** What the company count did to this quote. Absent on Free and Scale, which
 *  have no company stepper (Free is one company; Scale is unlimited). */
export interface CompanyBreakdown {
  requested: number;
  included: number;
  extra: number;
  /** Price of one extra company in this market, with its provenance. Markets
   *  with no price table of their own are quoted the USD/default price, the
   *  same fallback their plan price takes. */
  pricePerExtra: typeof EXTRA_COMPANY_PRICE_DEFAULT;
  extraCompaniesAnnualCost: number;
  /** The yearly offer rate this count earns, 0 on monthly billing. */
  yearlyOfferPct: number;
  note: string;
}

export interface EstimateAnnualCostResult {
  plan: PlanType;
  planName: string;
  country: SupportedCountryCode | 'default';
  billing: 'annual' | 'monthly';
  currency: string | null;
  lineItems: CostLineItem[];
  planAnnualCost: number;
  addOnsAnnualCost: number;
  creditPacksOneTime: number;
  extraCompaniesAnnualCost: number;
  companies: CompanyBreakdown | null;
  totalFirstYear: number;
  annualBillingSavings: number;
  signupUrl: string | null;
  warnings: string[];
  note: string;
}

const money = (n: number): number => Math.round(n * 100) / 100;

export function estimateAnnualCost(args: EstimateAnnualCostArgs): EstimateAnnualCostResult {
  const billing = args.billing ?? 'annual';
  const warnings: string[] = [];

  const { plans } = listPlans(args.country ? { country: args.country } : {});
  const byPlan = new Map(plans.map((p) => [p.plan, p]));

  const target = byPlan.get(args.plan);
  const price = target?.prices[0];
  const currency = price ? String(price.currency) : null;

  const lineItems: CostLineItem[] = [];

  // --- Companies ---------------------------------------------------------
  // Mirrors the marketing site's pricing card exactly: the plan PORTION is
  // discounted at the rate the company count earns (30% base, 38% from two
  // extra companies), applied to the yearly LIST price so a deeper rate
  // REPLACES the base one rather than compounding with an `annual` figure that
  // already carries 30%. The extra-company add-on is charged at face value on
  // every tier. Free and Scale never show a stepper.
  const included = INCLUDED_COMPANIES[args.plan] ?? 0;
  const stepperApplies = Boolean(price) && price!.monthly > 0 && args.plan !== 'scale' && included > 0;
  const requestedCompanies = stepperApplies
    ? Math.max(included, args.companies ?? included)
    : included;
  const extraCompanies = Math.max(0, requestedCompanies - included);
  const perExtra = args.country
    ? EXTRA_COMPANY_PRICES[args.country as keyof typeof EXTRA_COMPANY_PRICES] ?? EXTRA_COMPANY_PRICE_DEFAULT
    : EXTRA_COMPANY_PRICE_DEFAULT;
  if (args.companies !== undefined && !stepperApplies) {
    warnings.push(
      args.plan === 'scale'
        ? 'Scale includes unlimited companies, so `companies` does not change the price.'
        : args.plan === 'free'
          ? 'The Free plan covers one company and cannot add more; `companies` was ignored.'
          : '`companies` does not apply to this plan and was ignored.',
    );
  }

  const offerAt = (yearly: boolean): number =>
    price
      ? yearlyOfferPct(args.plan, {
          yearly,
          companies: requestedCompanies,
          included,
          country: args.country,
        })
      : 0;
  // The rate this quote actually gets (0 on monthly billing, which is never
  // discounted) and the rate yearly billing WOULD get, for the saving line.
  const offerPct = offerAt(billing === 'annual');
  const yearlyOfferPctIfAnnual = offerAt(true);

  // --- Plan line ---------------------------------------------------------
  // `anchorAnnual` is the yearly list price; where a tier is not discounted it
  // is 0 and `annual` IS the list price.
  const listAnnual = price ? (price.anchorAnnual > 0 ? price.anchorAnnual : price.annual) : 0;
  const planAnnualCost = price
    ? billing === 'annual'
      ? money(offerPct > 0 ? discountedAnnualBy(listAnnual, offerPct) : price.annual)
      : money(price.monthly * 12)
    : 0;
  // Always "what paying yearly saves against paying monthly", whichever cadence
  // was asked for — so a monthly quote still shows what switching would save.
  // Priced at THIS company count, since the count sets the yearly rate.
  const annualChargeIfAnnual = price
    ? money(yearlyOfferPctIfAnnual > 0 ? discountedAnnualBy(listAnnual, yearlyOfferPctIfAnnual) : price.annual)
    : 0;
  const annualBillingSavings = price ? Math.max(0, money(price.monthly * 12 - annualChargeIfAnnual)) : 0;
  if (target) {
    lineItems.push({
      item: `${target.name} (${billing} billing${offerPct > 0 ? `, ${offerPct}% yearly offer` : ''})`,
      kind: 'plan',
      recurrence: 'annual',
      amount: planAnnualCost,
    });
  } else {
    warnings.push(`No price row resolved for plan "${args.plan}"${args.country ? ` in ${args.country}` : ''}.`);
  }

  // --- Add-ons -----------------------------------------------------------
  let addOnsAnnualCost = 0;
  for (const addOnId of args.addOns ?? []) {
    const addOn = byPlan.get(addOnId);
    const ap = addOn?.prices[0];
    if (!addOn || !ap) {
      warnings.push(`Add-on "${addOnId}" has no price for this country; skipped.`);
      continue;
    }
    const amount = billing === 'annual' ? money(ap.annual) : money(ap.monthly * 12);
    addOnsAnnualCost = money(addOnsAnnualCost + amount);
    lineItems.push({ item: addOn.name, kind: 'add-on', recurrence: 'annual', amount });
  }

  // --- Credit packs (one-time) ------------------------------------------
  let creditPacksOneTime = 0;
  if ((args.creditPacks ?? []).length > 0) {
    if (args.plan === 'free') {
      warnings.push('Credit packs require a paid plan; Free users should upgrade for more AI credits.');
    }
    const { creditPacks } = listCreditPacks(args.country ? { country: args.country } : {});
    const byPack = new Map(creditPacks.map((p) => [p.id, p]));
    for (const req of args.creditPacks ?? []) {
      const pack = byPack.get(req.id);
      const pp = pack?.prices[0];
      if (!pack || !pp) {
        warnings.push(`Credit pack "${req.id}" has no price for this country; skipped.`);
        continue;
      }
      const qty = req.quantity ?? 1;
      const amount = money(pp.price * qty);
      creditPacksOneTime = money(creditPacksOneTime + amount);
      lineItems.push({
        item: `${pack.name}${qty > 1 ? ` x${qty}` : ''} (${pack.credits.toLocaleString()} credits each)`,
        kind: 'credit-pack',
        recurrence: 'one-time',
        amount,
      });
    }
  }

  // --- Extra companies ---------------------------------------------------
  let extraCompaniesAnnualCost = 0;
  if (extraCompanies > 0) {
    const each = billing === 'annual' ? perExtra.annual : perExtra.monthly * 12;
    extraCompaniesAnnualCost = money(each * extraCompanies);
    lineItems.push({
      item: `${extraCompanies} extra compan${extraCompanies === 1 ? 'y' : 'ies'} (${target?.name ?? args.plan} includes ${included})`,
      kind: 'extra-company',
      recurrence: 'annual',
      amount: extraCompaniesAnnualCost,
    });
  }

  const companies: CompanyBreakdown | null = stepperApplies
    ? {
        requested: requestedCompanies,
        included,
        extra: extraCompanies,
        pricePerExtra: perExtra,
        extraCompaniesAnnualCost,
        yearlyOfferPct: offerPct,
        note:
          `${target?.name ?? args.plan} includes ${included} compan${included === 1 ? 'y' : 'ies'}; each extra one is charged at face value. ` +
          (billing === 'annual'
            ? `On yearly billing the company count sets the offer rate: ${offerPct}% here (30% base, 38% from two extra companies; the ladder stops at 38%). It is taken off the yearly list price, not off the already-discounted annual figure.`
            : 'Monthly billing is never discounted at any company count.'),
      }
    : null;

  const totalFirstYear = money(planAnnualCost + addOnsAnnualCost + creditPacksOneTime + extraCompaniesAnnualCost);

  return {
    plan: args.plan,
    planName: target?.name ?? args.plan,
    country: args.country ?? 'default',
    billing,
    currency,
    lineItems,
    planAnnualCost,
    addOnsAnnualCost,
    creditPacksOneTime,
    extraCompaniesAnnualCost,
    companies,
    totalFirstYear,
    annualBillingSavings,
    signupUrl: target?.publicSignupUrl ?? null,
    warnings,
    note:
      'Itemized estimate, not a quote. Plan, add-ons and extra companies are recurring annual; credit packs are one-time. ' +
      'On yearly billing the plan line already carries the yearly offer at the rate the company count earns — see `companies.yearlyOfferPct` ' +
      'and do not discount it again. `annualBillingSavings` is the first-year saving against paying this plan monthly, which is a ' +
      'different and larger figure than the yearly offer percentage. Taxes and further checkout discounts are not included. ' +
      'Confirm with list_plans / list_credit_packs.',
  };
}
