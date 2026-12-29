/**
 * Per-country feature + compliance support matrix.
 *
 * Public-only — describes what HelloBooks ships in each market. No customer
 * data, no usage stats. Sourced from marketing pages /au, /in/gst, /uk-vat,
 * and /us pricing pages.
 */

import {
  SUPPORTED_COUNTRIES,
  countryMarketingUrl,
  type CountryTier,
  type SupportedCountryEntry,
  type SupportedCountryCode,
} from './supportedCountries.js';

export interface CountryFeature {
  key: string;
  label: string;
  description: string;
}

export interface ComplianceFramework {
  key: string;
  label: string;
  authority: string;
  version?: string;
  status: 'live' | 'beta' | 'coming-soon';
  certInfo?: string;
}

export interface CountrySupport {
  country: SupportedCountryCode;
  countryName: string;
  defaultCurrency: string;
  supportTier?: CountryTier;
  flag?: string;
  features: CountryFeature[];
  compliance: ComplianceFramework[];
  marketingUrl: string;
  pricingUrl?: string;
  coverageNote?: string;
}

type DetailedCountrySupport = Omit<CountrySupport,
  'supportTier' | 'flag' | 'pricingUrl' | 'coverageNote'
> & Partial<Pick<CountrySupport, 'supportTier' | 'flag' | 'pricingUrl' | 'coverageNote'>>;

const DETAILED_COUNTRY_SUPPORT: DetailedCountrySupport[] = [
  {
    country: 'AU',
    countryName: 'Australia',
    defaultCurrency: 'AUD',
    marketingUrl: 'https://hellobooks.ai/au',
    features: [
      { key: 'bas-prefill', label: 'BAS pre-fill',
        description: 'Auto-populate G1, 1A, 1B, W1, W2 from ledger.' },
      { key: 'stp-phase2', label: 'STP Phase 2 payroll',
        description: 'Single Touch Payroll with disaggregated income types.' },
      { key: 'super-stream', label: 'SuperStream',
        description: 'Superannuation contributions to clearing house.' },
      { key: 'fbt-tracking', label: 'FBT tracking',
        description: 'Fringe Benefits Tax category tagging on transactions.' },
      { key: 'abn-lookup', label: 'ABN lookup',
        description: 'Live ABN registry validation when adding suppliers.' },
      { key: 'gst-tax-codes', label: 'GST tax codes',
        description: 'GST Free, Input Taxed, GST on Capital, Export.' },
    ],
    compliance: [
      { key: 'bas', label: 'Business Activity Statement', authority: 'ATO',
        version: 'GST Act 1999', status: 'live',
        certInfo: 'BAS Agent partner program' },
      { key: 'stp2', label: 'Single Touch Payroll Phase 2', authority: 'ATO',
        version: 'STP2', status: 'live' },
      { key: 'tpar', label: 'Taxable Payments Annual Report', authority: 'ATO',
        status: 'live' },
    ],
  },
  {
    country: 'IN',
    countryName: 'India',
    defaultCurrency: 'INR',
    marketingUrl: 'https://hellobooks.ai/in/gst',
    features: [
      { key: 'gst-einvoice', label: 'GST e-invoicing',
        description: 'IRN generation with signed QR code via GSTN IRP.' },
      { key: 'eway-bill', label: 'E-way bill',
        description: 'Generate, update, cancel e-way bills.' },
      { key: 'gstr-1', label: 'GSTR-1',
        description: 'Outward supply return preparation and JSON export.' },
      { key: 'gstr-3b', label: 'GSTR-3B',
        description: 'Summary return computation from ledger.' },
      { key: 'tds-tcs', label: 'TDS / TCS',
        description: 'Income-tax TDS and GST TCS handling.' },
      { key: 'hsn-sac', label: 'HSN / SAC codes',
        description: 'HSN/SAC catalog and GST rate auto-mapping.' },
      { key: 'reverse-charge', label: 'Reverse charge mechanism',
        description: 'RCM tagging on bills and journal entries.' },
    ],
    compliance: [
      { key: 'gst-act', label: 'GST Act 2017', authority: 'GSTN / CBIC',
        version: 'CGST/SGST/IGST', status: 'live' },
      { key: 'einvoice-irp', label: 'E-Invoice IRP', authority: 'GSTN',
        version: 'Schema v1.1', status: 'live' },
      { key: 'eway-bill-act', label: 'E-Way Bill', authority: 'GSTN',
        status: 'live' },
      { key: 'income-tax-act', label: 'Income Tax Act 1961', authority: 'CBDT',
        status: 'live' },
    ],
  },
  {
    country: 'GB',
    countryName: 'United Kingdom',
    defaultCurrency: 'GBP',
    marketingUrl: 'https://hellobooks.ai/uk',
    features: [
      { key: 'mtd-vat', label: 'Making Tax Digital VAT',
        description: 'MTD-compliant digital VAT submission to HMRC.' },
      { key: 'cis', label: 'CIS deductions',
        description: 'Construction Industry Scheme deduction tracking.' },
      { key: 'rti-payroll', label: 'RTI payroll',
        description: 'Real Time Information PAYE submissions.' },
      { key: 'reverse-charge-vat', label: 'Reverse charge VAT',
        description: 'Domestic reverse charge for construction.' },
    ],
    compliance: [
      { key: 'mtd', label: 'Making Tax Digital for VAT', authority: 'HMRC',
        version: 'MTD v2', status: 'live',
        certInfo: 'Recognised by HMRC (sandbox + production)' },
      { key: 'rti', label: 'PAYE Real Time Information', authority: 'HMRC',
        status: 'beta' },
    ],
  },
  {
    country: 'US',
    countryName: 'United States',
    defaultCurrency: 'USD',
    marketingUrl: 'https://hellobooks.ai/us',
    features: [
      { key: 'form-1099', label: '1099 generation',
        description: '1099-NEC and 1099-MISC vendor reporting.' },
      { key: 'sales-tax', label: 'Sales tax tracking',
        description: 'Multi-state sales tax with nexus configuration.' },
      { key: 'w9-collection', label: 'W-9 collection',
        description: 'Vendor TIN collection workflow.' },
      { key: 'plaid-bank-feed', label: 'Plaid bank feeds',
        description: 'Bank, credit card, and loan account feeds via Plaid.' },
    ],
    compliance: [
      { key: '1099', label: '1099 reporting', authority: 'IRS',
        status: 'live' },
      { key: 'sales-tax-multistate', label: 'Multi-state sales tax',
        authority: 'State revenue authorities', status: 'live' },
    ],
  },
  {
    country: 'CA',
    countryName: 'Canada',
    defaultCurrency: 'CAD',
    marketingUrl: 'https://hellobooks.ai/ca',
    features: [
      { key: 'gst-hst', label: 'GST / HST',
        description: 'Federal and harmonized sales tax tracking.' },
      { key: 'pst-qst', label: 'PST / QST',
        description: 'Provincial and Quebec sales tax.' },
      { key: 'ca-default-tax-codes', label: '16 default tax codes',
        description: 'Seeded on entity creation: GST 5% / zero-rated / exempt, HST for ON (13%), NS (14%), NB, PE and NL (15%), PST for BC (7%) and SK (6%), Manitoba RST (7%), Québec QST (9.975%), and GST + provincial combined codes for BC, SK, MB and QC. Full list in list_tax_rates (country=CA).' },
    ],
    compliance: [
      { key: 'cra-gst', label: 'GST/HST Return', authority: 'CRA',
        status: 'live' },
    ],
  },
  {
    country: 'AE',
    countryName: 'United Arab Emirates',
    defaultCurrency: 'AED',
    marketingUrl: 'https://hellobooks.ai/ae',
    features: [
      { key: 'vat-uae', label: 'UAE VAT',
        description: '5% VAT tracking with FTA-compliant tax invoices.' },
      { key: 'corp-tax-uae', label: 'UAE Corporate Tax',
        description: '9% corporate-tax categorization & tracking with Free Zone splits; full computation and FTA filing on the roadmap.' },
    ],
    compliance: [
      { key: 'fta-vat', label: 'FTA VAT', authority: 'Federal Tax Authority',
        status: 'live' },
    ],
  },
  {
    country: 'SG',
    countryName: 'Singapore',
    defaultCurrency: 'SGD',
    marketingUrl: 'https://hellobooks.ai/sg',
    features: [
      { key: 'gst-sg', label: 'Singapore GST',
        description: 'GST tracking with IRAS-compliant invoicing.' },
      { key: 'cpf', label: 'CPF contributions',
        description: 'Central Provident Fund contribution tracking.' },
    ],
    compliance: [
      { key: 'iras-gst', label: 'IRAS GST F5', authority: 'IRAS',
        status: 'live' },
    ],
  },
  {
    country: 'NZ',
    countryName: 'New Zealand',
    defaultCurrency: 'NZD',
    marketingUrl: 'https://hellobooks.ai/nz',
    features: [
      { key: 'gst-nz', label: 'NZ GST',
        description: '15% GST tracking and return preparation.' },
    ],
    compliance: [
      { key: 'ird-gst', label: 'IRD GST101A', authority: 'Inland Revenue',
        status: 'live' },
    ],
  },
  {
    country: 'MU',
    countryName: 'Mauritius',
    defaultCurrency: 'MUR',
    marketingUrl: 'https://hellobooks.ai/mu',
    features: [
      { key: 'mauritius-vat-15', label: 'Mauritius VAT computation at 15%',
        description: 'Track input and output VAT at the Mauritius 15% rate for MRA return preparation.' },
      { key: 'mur-base-ledger', label: 'MUR base ledger with multi-currency',
        description: 'Record Mauritian rupee books while handling foreign-currency transactions and exchange-rate conversion.' },
      { key: 'mauritius-invoice-fields', label: 'Mauritius compliance invoice fields',
        description: 'Include MRA Business Registration Number (BRN), VAT registration number, and Mauritius VAT Act invoice fields.' },
      { key: 'mauritius-ai-categorization', label: 'Mauritius AI categorization',
        description: 'Categorize transactions with Mauritius accounting vocabulary and local rate-card context.' },
    ],
    compliance: [
      { key: 'mra-vat-tracking', label: 'Mauritius VAT tracking', authority: 'Mauritius Revenue Authority',
        version: '15% VAT', status: 'live' },
      { key: 'mra-e-services', label: 'MRA e-services VAT return filing', authority: 'Mauritius Revenue Authority',
        status: 'coming-soon' },
      { key: 'mauritius-payroll-statutory', label: 'NPF / NSF / PAYE payroll returns', authority: 'Mauritius Revenue Authority / Mauritius statutory payroll',
        status: 'coming-soon' },
    ],
    coverageNote:
      'Mauritius support covers MUR books, VAT computation, invoice fields, and AI categorization. Direct MRA e-services filing and statutory payroll returns are planned, not advertised as live filing.',
  },
  {
    country: 'TH',
    countryName: 'Thailand',
    defaultCurrency: 'THB',
    marketingUrl: 'https://hellobooks.ai/th',
    features: [
      { key: 'th-vat-7', label: 'Thailand VAT at 7%',
        description: 'Compute 7% output VAT and creditable input VAT from posted transactions; zero-rated exports issued at 0%.' },
      { key: 'th-pp30', label: 'PP.30 (PP30 / ภ.พ.30) monthly VAT return preparation',
        description: 'Generate a review-ready monthly PP.30 VAT summary from the same ledger the books post to. You file it yourself with the Revenue Department (rd.go.th); direct e-filing from HelloBooks is not live yet.' },
      { key: 'th-tax-invoice', label: 'Thai tax invoice (ใบกำกับภาษี)',
        description: 'Sales invoices carry the customer tax ID and split the taxable base from 7% output VAT. Branch number is not modelled yet.' },
      { key: 'th-thb-books', label: 'THB books with multi-currency',
        description: 'Keep the ledger in Thai Baht with USD/EUR and other foreign-currency transactions; FX differences post automatically and VAT is computed on the THB equivalent at the tax-invoice-date rate.' },
      { key: 'th-statement-import', label: 'Thai bank statement import',
        description: 'Bring Thai bank data in by PDF, CSV or Excel statement import; direct bank feeds are not available for Thailand.' },
      { key: 'th-ai-categorization', label: 'Thailand AI categorization',
        description: 'Categorize imported transactions to the chart of accounts, learning Thai vendors and customers over time.' },
    ],
    compliance: [
      { key: 'rd-vat-pp30', label: 'PP.30 VAT return preparation', authority: 'Revenue Department (Thailand)',
        version: '7% VAT', status: 'live' },
      { key: 'rd-vat-efiling', label: 'Revenue Department VAT e-filing', authority: 'Revenue Department (Thailand)',
        status: 'coming-soon' },
    ],
    coverageNote:
      'Thailand support covers THB books, 7% VAT computation, Thai tax invoices (ใบกำกับภาษี), AI categorization and monthly PP.30 VAT return preparation from the ledger. Direct e-filing to the Revenue Department is planned, not advertised as live filing. Bank data is by statement import (no direct feed); branch-number modelling and withholding-tax (PND) returns are not yet covered.',
  },
];

const DETAILED_BY_COUNTRY = new Map<SupportedCountryCode, DetailedCountrySupport>(
  DETAILED_COUNTRY_SUPPORT.map((country) => [country.country, country]),
);

function pricingUrlFor(country: SupportedCountryEntry): string {
  const hubPath = 'hubPath' in country ? country.hubPath : undefined;
  return hubPath ? `https://hellobooks.ai${hubPath}/pricing` : 'https://hellobooks.ai/pricing';
}

function genericFeatures(country: SupportedCountryEntry): CountryFeature[] {
  const tierLabel = country.tier === 'full'
    ? 'tax-intelligence pack'
    : 'localized vocabulary and rate-card pack';
  return [
    {
      key: `${country.iso.toLowerCase()}-local-currency-books`,
      label: `${country.currency} books and reports`,
      description: `Keep the business ledger, reports, invoices, and customer balances in ${country.currency} for ${country.name}.`,
    },
    {
      key: `${country.iso.toLowerCase()}-ai-categorization`,
      label: `${country.name} AI categorization`,
      description: `Use the ${country.name} ${tierLabel} for accounting vocabulary, tax terms, and categorization context.`,
    },
  ];
}

function genericCoverageNote(country: SupportedCountryEntry): string {
  if (country.tier === 'full') {
    return `${country.name} is listed on the website as a full tax-intelligence country. This MCP row exposes the public country hub and generic support summary; detailed filing frameworks are only listed when separately curated in this catalog.`;
  }
  return `${country.name} is listed on the website for localized vocabulary and rate-card support. This does not claim local statutory e-filing is live.`;
}

function buildCountrySupport(country: SupportedCountryEntry): CountrySupport {
  const detail = DETAILED_BY_COUNTRY.get(country.iso);
  if (detail) {
    return {
      ...detail,
      supportTier: country.tier,
      flag: country.flag,
      pricingUrl: detail.pricingUrl ?? pricingUrlFor(country),
      coverageNote: detail.coverageNote ?? genericCoverageNote(country),
    };
  }

  return {
    country: country.iso,
    countryName: country.name,
    defaultCurrency: country.currency,
    supportTier: country.tier,
    flag: country.flag,
    features: genericFeatures(country),
    compliance: [],
    marketingUrl: countryMarketingUrl(country),
    pricingUrl: pricingUrlFor(country),
    coverageNote: genericCoverageNote(country),
  };
}

export const COUNTRY_SUPPORT: CountrySupport[] = SUPPORTED_COUNTRIES.map(buildCountrySupport);
