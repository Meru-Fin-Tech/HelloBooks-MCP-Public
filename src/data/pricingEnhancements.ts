/**
 * Pricing enhancements — MCP-surfaced marketing data that enriches the
 * base plan catalog in plans.ts with ROI signals, migration paths,
 * industry recommendations, and competitive positioning.
 *
 * All figures are estimates based on published plan features and industry
 * benchmarks. No fabricated prices — everything ties back to plans.ts.
 */

import type { PlanType } from './plans.js';

// ── ROI Calculator Data ─────────────────────────────────────────────────

export interface PlanROI {
  plan: PlanType;
  estimatedHoursSavedPerMonth: number;
  manualBookkeepingCostPerMonth: { currency: 'USD'; low: number; high: number };
  breakEvenMonths: number;
  keyAutomations: string[];
}

export const PLAN_ROI: readonly PlanROI[] = [
  {
    plan: 'free',
    estimatedHoursSavedPerMonth: 4,
    manualBookkeepingCostPerMonth: { currency: 'USD', low: 0, high: 0 },
    breakEvenMonths: 0,
    keyAutomations: [
      'AI transaction categorization',
      'Invoice generation',
      'Basic financial reports',
    ],
  },
  {
    plan: 'starter',
    estimatedHoursSavedPerMonth: 10,
    manualBookkeepingCostPerMonth: { currency: 'USD', low: 150, high: 300 },
    breakEvenMonths: 1,
    keyAutomations: [
      'Bank feed auto-import',
      'AI categorization with learning',
      'Recurring invoice automation',
      'Multi-currency support',
    ],
  },
  {
    plan: 'pro',
    estimatedHoursSavedPerMonth: 25,
    manualBookkeepingCostPerMonth: { currency: 'USD', low: 300, high: 600 },
    breakEvenMonths: 1,
    keyAutomations: [
      'Full bank reconciliation autopilot',
      'Invoice-to-payment matching',
      'Bill approval workflows',
      'Advanced financial reporting',
      'Project cost tracking',
    ],
  },
  {
    plan: 'business',
    estimatedHoursSavedPerMonth: 40,
    manualBookkeepingCostPerMonth: { currency: 'USD', low: 500, high: 1200 },
    breakEvenMonths: 1,
    keyAutomations: [
      'Multi-entity consolidation',
      'Intercompany transactions',
      'Custom approval chains',
      'Budget vs actual tracking',
      'Department-level P&L',
    ],
  },
  {
    plan: 'scale',
    estimatedHoursSavedPerMonth: 80,
    manualBookkeepingCostPerMonth: { currency: 'USD', low: 1500, high: 4000 },
    breakEvenMonths: 1,
    keyAutomations: [
      'Enterprise multi-entity management',
      'Advanced consolidation',
      'Custom integrations via API',
      'Dedicated AI credit pool',
      'Priority support',
    ],
  },
];

// ── Plan Migration Paths ────────────────────────────────────────────────

export interface MigrationPath {
  from: PlanType;
  to: PlanType;
  direction: 'upgrade' | 'downgrade';
  triggers: string[];
  benefits: string[];
}

export const MIGRATION_PATHS: readonly MigrationPath[] = [
  {
    from: 'free',
    to: 'starter',
    direction: 'upgrade',
    triggers: [
      'Approaching 200 lifetime transaction limit',
      'Need bank feed connections',
      'Want multi-currency support',
      'Need recurring invoices',
    ],
    benefits: [
      'Unlimited transactions',
      'Bank feed auto-import',
      'Multi-currency support',
      'Monthly AI credit refresh',
    ],
  },
  {
    from: 'starter',
    to: 'pro',
    direction: 'upgrade',
    triggers: [
      'More than 1 company entity',
      'Need purchase orders or bills workflow',
      'Want project cost tracking',
      'Need advanced reporting (P&L by class)',
    ],
    benefits: [
      'Bill management with approval workflows',
      'Purchase order tracking',
      'Project and class tracking',
      'Advanced financial reports',
    ],
  },
  {
    from: 'pro',
    to: 'business',
    direction: 'upgrade',
    triggers: [
      'Managing 3+ companies',
      'Need intercompany transactions',
      'Want department-level budgets',
      'Need custom approval chains',
    ],
    benefits: [
      'Multi-entity consolidation',
      'Intercompany transaction management',
      'Budget vs actual by department',
      'Custom multi-step approvals',
    ],
  },
  {
    from: 'business',
    to: 'scale',
    direction: 'upgrade',
    triggers: [
      'Managing 10+ companies',
      'Need API-driven integrations',
      'High transaction volume (10k+/month)',
      'Want priority support and dedicated CSM',
    ],
    benefits: [
      'Enterprise API access',
      'Dedicated AI credit pool',
      'Priority support',
      'Custom onboarding',
    ],
  },
];

// ── Feature Availability Matrix ─────────────────────────────────────────

export interface FeatureAvailability {
  feature: string;
  category: string;
  free: boolean;
  starter: boolean;
  pro: boolean;
  business: boolean;
  scale: boolean;
}

export const FEATURE_MATRIX: readonly FeatureAvailability[] = [
  { feature: 'AI transaction categorization', category: 'AI', free: true, starter: true, pro: true, business: true, scale: true },
  { feature: 'Invoice creation & sending', category: 'AR', free: true, starter: true, pro: true, business: true, scale: true },
  { feature: 'Bank feed connections', category: 'Banking', free: false, starter: true, pro: true, business: true, scale: true },
  { feature: 'Multi-currency', category: 'Core', free: false, starter: true, pro: true, business: true, scale: true },
  { feature: 'Recurring invoices', category: 'AR', free: false, starter: true, pro: true, business: true, scale: true },
  { feature: 'Bill management', category: 'AP', free: false, starter: false, pro: true, business: true, scale: true },
  { feature: 'Purchase orders', category: 'AP', free: false, starter: false, pro: true, business: true, scale: true },
  { feature: 'Project tracking', category: 'Projects', free: false, starter: false, pro: true, business: true, scale: true },
  { feature: 'Class/department tracking', category: 'Core', free: false, starter: false, pro: true, business: true, scale: true },
  { feature: 'Multi-entity consolidation', category: 'Enterprise', free: false, starter: false, pro: false, business: true, scale: true },
  { feature: 'Intercompany transactions', category: 'Enterprise', free: false, starter: false, pro: false, business: true, scale: true },
  { feature: 'Custom approval workflows', category: 'Enterprise', free: false, starter: false, pro: false, business: true, scale: true },
  { feature: 'Budget vs actual', category: 'Reporting', free: false, starter: false, pro: false, business: true, scale: true },
  { feature: 'API access', category: 'Developer', free: false, starter: false, pro: false, business: false, scale: true },
  { feature: 'Dedicated AI credit pool', category: 'AI', free: false, starter: false, pro: false, business: false, scale: true },
  { feature: 'Priority support', category: 'Support', free: false, starter: false, pro: false, business: false, scale: true },
  { feature: 'GST filing (India)', category: 'Compliance', free: true, starter: true, pro: true, business: true, scale: true },
  { feature: 'e-Invoicing (India)', category: 'Compliance', free: false, starter: false, pro: true, business: true, scale: true },
  { feature: 'Sales tax (US)', category: 'Compliance', free: true, starter: true, pro: true, business: true, scale: true },
  { feature: 'VAT (UK/EU)', category: 'Compliance', free: true, starter: true, pro: true, business: true, scale: true },
];

// ── Competitive Positioning ─────────────────────────────────────────────

export interface CompetitiveBenchmark {
  segment: string;
  helloBooksPlan: PlanType;
  competitorPriceRange: { currency: 'USD'; low: number; high: number };
  helloBooksSaving: string;
  differentiators: string[];
}

export const COMPETITIVE_BENCHMARKS: readonly CompetitiveBenchmark[] = [
  {
    segment: 'Solo freelancer / micro-business',
    helloBooksPlan: 'free',
    competitorPriceRange: { currency: 'USD', low: 15, high: 30 },
    helloBooksSaving: 'Free vs $15-30/mo from competitors',
    differentiators: [
      'Free tier with AI categorization (competitors charge for AI)',
      'No time-limited trial — free forever up to 200 transactions',
      '187 countries supported vs typical 5-10',
    ],
  },
  {
    segment: 'Growing small business',
    helloBooksPlan: 'starter',
    competitorPriceRange: { currency: 'USD', low: 30, high: 80 },
    helloBooksSaving: 'Up to 60% less than comparable plans',
    differentiators: [
      'Bank feeds included (competitors often charge extra)',
      'AI categorization with learning at no extra cost',
      'Multi-currency included in base tier',
    ],
  },
  {
    segment: 'Multi-entity business',
    helloBooksPlan: 'business',
    competitorPriceRange: { currency: 'USD', low: 150, high: 400 },
    helloBooksSaving: 'Up to 50% less for equivalent features',
    differentiators: [
      'Intercompany transactions built in',
      'No per-user pricing — flat rate per company',
      'AI-powered consolidation',
    ],
  },
];

// ── Volume Discount Messaging ───────────────────────────────────────────

export interface CreditPackValue {
  pack: 'boost' | 'power' | 'mega' | 'ultra';
  credits: number;
  perCreditSaving: string;
  bestFor: string;
}

export const CREDIT_PACK_VALUE: readonly CreditPackValue[] = [
  {
    pack: 'boost',
    credits: 5000,
    perCreditSaving: 'Base rate',
    bestFor: 'Light AI usage — occasional categorization and report generation',
  },
  {
    pack: 'power',
    credits: 15000,
    perCreditSaving: '10% less per credit vs boost',
    bestFor: 'Regular AI usage — daily categorization, weekly reports, monthly close assistance',
  },
  {
    pack: 'mega',
    credits: 50000,
    perCreditSaving: '20% less per credit vs boost',
    bestFor: 'Heavy AI usage — high-volume transaction matching, multi-entity reporting',
  },
  {
    pack: 'ultra',
    credits: 150000,
    perCreditSaving: '30% less per credit vs boost',
    bestFor: 'Enterprise AI usage — full autopilot across multiple entities with daily closes',
  },
];

// ── Industry-Specific Recommendations ───────────────────────────────────

export interface IndustryRecommendation {
  industry: string;
  recommendedPlan: PlanType;
  whyThisPlan: string;
  keyFeatures: string[];
  typicalCompanyCount: string;
  addOns: PlanType[];
}

export const INDUSTRY_RECOMMENDATIONS: readonly IndustryRecommendation[] = [
  {
    industry: 'SaaS / Technology',
    recommendedPlan: 'pro',
    whyThisPlan: 'Multi-currency for global customers, project tracking for R&D costs, recurring invoicing for subscriptions',
    keyFeatures: ['Multi-currency', 'Recurring invoices', 'Project tracking', 'Revenue recognition'],
    typicalCompanyCount: '1-2',
    addOns: [],
  },
  {
    industry: 'Retail / E-commerce',
    recommendedPlan: 'business',
    whyThisPlan: 'High transaction volume with AI matching, inventory-aware accounting, multi-location support',
    keyFeatures: ['AI categorization at scale', 'Inventory tracking', 'Multi-location', 'Sales tax automation'],
    typicalCompanyCount: '2-5',
    addOns: ['warehouse-addon'],
  },
  {
    industry: 'Professional Services',
    recommendedPlan: 'pro',
    whyThisPlan: 'Project-based billing, time tracking integration, client-level P&L',
    keyFeatures: ['Project tracking', 'Class tracking', 'Invoice customization', 'Expense claims'],
    typicalCompanyCount: '1-3',
    addOns: [],
  },
  {
    industry: 'Manufacturing',
    recommendedPlan: 'business',
    whyThisPlan: 'BOM tracking, multi-entity for factory + sales, purchase order workflow',
    keyFeatures: ['Purchase orders', 'GRN tracking', 'Multi-entity', 'Approval workflows'],
    typicalCompanyCount: '3-5',
    addOns: ['manufacturing-addon', 'warehouse-addon'],
  },
  {
    industry: 'CPA / Accounting Firm',
    recommendedPlan: 'cpa',
    whyThisPlan: 'Free Partner Program with client management, bulk operations, and practice tools',
    keyFeatures: ['Unlimited client companies', 'Practice management', 'Client portal', 'Bulk operations'],
    typicalCompanyCount: '10-100+',
    addOns: [],
  },
  {
    industry: 'Real Estate',
    recommendedPlan: 'business',
    whyThisPlan: 'Multi-entity per property, intercompany transactions, class tracking by property',
    keyFeatures: ['Multi-entity', 'Class tracking', 'Intercompany', 'Budget tracking'],
    typicalCompanyCount: '5-20',
    addOns: [],
  },
  {
    industry: 'Non-Profit',
    recommendedPlan: 'starter',
    whyThisPlan: 'Affordable with fund tracking via classes, donor invoicing, grant reporting',
    keyFeatures: ['Class tracking for funds', 'Invoice for donations', 'Budget vs actual', 'Financial reports'],
    typicalCompanyCount: '1',
    addOns: [],
  },
  {
    industry: 'Import / Export',
    recommendedPlan: 'pro',
    whyThisPlan: 'Multi-currency essential, customs duty tracking, LC/bill of exchange support',
    keyFeatures: ['Multi-currency', 'Purchase orders', 'GRN tracking', 'Custom fields'],
    typicalCompanyCount: '1-3',
    addOns: ['warehouse-addon'],
  },
];
