/**
 * HelloBooks AI agents, as discovery descriptors for /.well-known/mcp.json.
 *
 * Marketing-safe on purpose: a name, a one-line summary and how to reach the
 * agent. No tool schemas, per-agent endpoints or counts; the authenticated tool
 * catalog stays private.
 *
 * Every signed-in agent names the FEATURES entries that back it, and
 * test/discovery.test.ts requires those to be live and marketed. An agent with
 * no such feature does not belong here. Ledger-changing agents must say they
 * need approval (see the safety model in capabilities.ts).
 */
export interface AgentDescriptor {
  id: string;
  name: string;
  description: string;
  category: string;
  access: 'public' | 'authenticated';
  /** Keys in FEATURES that back this agent. Empty only for the public one. */
  featureKeys: readonly string[];
}

export const AGENT_CATALOG: readonly AgentDescriptor[] = [
  // Assistant
  { id: 'bookkeeping-assistant', name: 'Bookkeeping Assistant', category: 'assistant', access: 'authenticated',
    description: 'In-app assistant that answers questions, drafts transactions for approval and runs reports by chat.',
    featureKeys: ['ai-chatbot'] },
  { id: 'voice-assistant', name: 'Voice Assistant', category: 'assistant', access: 'authenticated',
    description: 'Spoken questions and answers over the books.',
    featureKeys: ['voice-ai'] },

  // Capture
  { id: 'document-extraction', name: 'Document Extraction', category: 'capture', access: 'authenticated',
    description: 'Extracts vendor, amount, line items and tax from bills, receipts and PDFs.',
    featureKeys: ['document-extraction'] },
  { id: 'document-template-generator', name: 'Document Template Generator', category: 'documents', access: 'authenticated',
    description: 'Generates branded invoice and document templates from a description.',
    featureKeys: ['ai-document-generation'] },

  // Books automation
  { id: 'transaction-categorization', name: 'Transaction Categorization', category: 'automation', access: 'authenticated',
    description: 'Suggests a ledger account for each bank transaction, for approval.',
    featureKeys: ['ai-categorization'] },
  { id: 'bank-reconciliation', name: 'Bank Reconciliation', category: 'automation', access: 'authenticated',
    description: 'Matches bank and imported statement lines to invoices and bills, for approval.',
    featureKeys: ['bank-reconciliation'] },
  { id: 'journal-posting', name: 'Journal Posting', category: 'automation', access: 'authenticated',
    description: 'Prepares journal entries; they post only after approval.',
    featureKeys: ['journal-entries'] },
  { id: 'depreciation-run', name: 'Depreciation Run', category: 'automation', access: 'authenticated',
    description: 'Computes fixed-asset depreciation; entries post only after approval.',
    featureKeys: ['fixed-assets'] },
  { id: 'intercompany-consolidation', name: 'Intercompany Consolidation', category: 'automation', access: 'authenticated',
    description: 'Consolidates P&L and Balance Sheet across entities with intercompany elimination.',
    featureKeys: ['consolidation'] },

  // Close and compliance
  { id: 'period-close', name: 'Period Close', category: 'close', access: 'authenticated',
    description: 'Guided period close: accruals, prepayments, depreciation, FX revaluation and period lock.',
    featureKeys: ['period-end-closing', 'period-locking'] },
  { id: 'filing-preview', name: 'Filing Preview', category: 'compliance', access: 'authenticated',
    description: 'Prepares supported statutory returns for review before filing.',
    featureKeys: ['gst-india', 'gstr3b-section-tools', 'uk-vat-mtd'] },
  { id: 'filing-submit', name: 'Filing Submit', category: 'compliance', access: 'authenticated',
    description: 'Submits supported statutory returns, only after the user approves.',
    featureKeys: ['gstr7-deductor', 'uk-vat-mtd'] },

  // Insight and audit
  { id: 'cfo-agent', name: 'CFO Agent', category: 'insight', access: 'authenticated',
    description: 'Plain-language commentary on live KPIs, flagging what needs attention.',
    featureKeys: ['cfo-dashboard'] },
  { id: 'financial-report-generator', name: 'Financial Report Generator', category: 'insight', access: 'authenticated',
    description: 'Builds financial reports such as profit and loss from the ledger.',
    featureKeys: ['profit-loss', 'balance-sheet'] },
  { id: 'auditor-pack-export', name: 'Auditor Pack Export', category: 'audit', access: 'authenticated',
    description: 'Pre-audit checklist with flagged exceptions, a supporting-document index and an evidence pack.',
    featureKeys: ['audit-compliance-report'] },

  // Onboarding
  { id: 'migration-import', name: 'Migration Import', category: 'platform', access: 'authenticated',
    description: 'One-time guided import of existing books into HelloBooks.',
    featureKeys: ['tally-import', 'ai-onboarding-assistant'] },

  // Served from this read-only server
  { id: 'public-knowledge', name: 'HelloBooks Public Knowledge', category: 'knowledge', access: 'public',
    description: 'Public read-only facts: plans, integrations, country support, compliance, deadlines, competitors, articles and videos.',
    featureKeys: [] },
];
