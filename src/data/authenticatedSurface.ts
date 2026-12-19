/**
 * Authenticated surface catalog — the MCP tool and REST API surfaces behind
 * OAuth that power Munimji, third-party integrations, and the agentic
 * accounting layer.
 *
 * This file is the PUBLIC, marketing-safe description of what the authenticated
 * surfaces expose — no credentials, no internal hostnames, no customer data.
 * It tells AI agents (and the marketing site) WHAT can be built, not HOW to
 * authenticate. For auth setup, the developer portal at developer.hellobooks.ai
 * is canonical.
 *
 * Data is organised into two halves:
 *   1. Authenticated MCP (~206 tools across 34 domains) — the AI chatbot backend
 *      that powers Munimji, Claude, Cursor and other AI agents.
 *   2. Authenticated REST API (491 operations across 109 resources) — the
 *      traditional CRUD surface for custom integrations, middleware, and ETL.
 *
 * Both surfaces read/write the same underlying ledger through the same
 * permission, validation and audit-trail stack, surfaced two ways.
 */

// ---------------------------------------------------------------------------
// MCP tool domains
// ---------------------------------------------------------------------------

export interface McpToolDomain {
  key: string;
  label: string;
  summary: string;
  toolCount: number;
  tools: string[];
  patterns: string[];
}

export const MCP_TOOL_DOMAINS: McpToolDomain[] = [
  {
    key: 'customers',
    label: 'Customers',
    summary: 'Full customer lifecycle — contacts, addresses, balances, groups, credit/debit cards.',
    toolCount: 14,
    tools: [
      'create_customer', 'get_customer_by_id', 'get_customers', 'update_customer',
      'get_customer_addresses', 'update_customer_address',
      'create_customer_contact_person', 'get_customer_contact_persons', 'update_customer_contact_person',
      'get_customer_balance_by_id', 'get_customer_balances',
      'create_customer_group', 'get_customer_groups', 'update_customer_group',
    ],
    patterns: ['CRUD with addresses, contact persons, balances', 'Group management', 'Card storage'],
  },
  {
    key: 'vendors',
    label: 'Vendors',
    summary: 'Vendor master — contacts, addresses, balances, groups, prepayments.',
    toolCount: 12,
    tools: [
      'create_vendor', 'get_vendor_by_id', 'get_vendors', 'update_vendor',
      'get_vendor_addresses', 'update_vendor_address',
      'get_vendor_contact_persons', 'update_vendor_contact_person',
      'get_vendor_balance_by_id',
      'create_vendor_group', 'get_vendor_groups', 'update_vendor_group',
    ],
    patterns: ['Mirrors customer structure', 'Balance tracking for payables'],
  },
  {
    key: 'invoices',
    label: 'Invoices (Sales)',
    summary: 'Sales invoices with line items, addresses, linked bills, and number lookup.',
    toolCount: 10,
    tools: [
      'create_invoice', 'get_invoice_by_id', 'get_invoice_by_number', 'get_invoices', 'update_invoice',
      'get_invoice_line_by_id', 'get_invoice_lines', 'update_invoice_line',
      'create_invoice_address', 'update_invoice_address',
    ],
    patterns: ['Line-item level CRUD', 'Lookup by number', 'Address management', 'Linked bill pass-through'],
  },
  {
    key: 'bills',
    label: 'Bills (Purchases)',
    summary: 'Purchase bills with line items, addresses, and update-ready fetches.',
    toolCount: 10,
    tools: [
      'create_bill', 'get_bill_by_id', 'get_bill_for_update', 'get_bills', 'update_bill',
      'get_bill_line_by_id', 'get_bill_lines', 'update_bill_line',
      'create_bill_address', 'update_bill_address',
    ],
    patterns: ['Line-item level CRUD', 'Optimistic concurrency (get_for_update)', 'Pending bill listing'],
  },
  {
    key: 'quotes',
    label: 'Quotes',
    summary: 'Sales quotes with line items and quote-to-sales-order conversion.',
    toolCount: 7,
    tools: [
      'create_quote', 'get_quote_by_id', 'get_quotes', 'update_quote',
      'get_quote_line_by_id', 'get_quote_lines',
      'convert_quote_to_sales_order',
    ],
    patterns: ['Quote-to-SO conversion', 'Line-item management'],
  },
  {
    key: 'sales-orders',
    label: 'Sales Orders',
    summary: 'Sales orders with line items, converted from quotes or created directly.',
    toolCount: 6,
    tools: [
      'create_sales_order', 'get_sales_order_by_id', 'get_sales_orders', 'update_sales_order',
      'get_sales_order_line_by_id', 'get_sales_order_lines',
    ],
    patterns: ['Fulfillment pipeline', 'Line-item management'],
  },
  {
    key: 'purchase-orders',
    label: 'Purchase Orders',
    summary: 'Purchase orders with line items, addresses, and number lookup.',
    toolCount: 9,
    tools: [
      'create_purchase_order', 'get_purchase_order_by_id', 'get_purchase_order_by_number',
      'get_purchase_orders', 'update_purchase_order',
      'get_purchase_order_line_by_id', 'get_purchase_order_lines',
      'update_purchase_order_line', 'get_purchase_order_addresses',
    ],
    patterns: ['Three-way matching (PO → GRN → Bill)', 'Number lookup'],
  },
  {
    key: 'grns',
    label: 'Goods Receipt Notes',
    summary: 'GRNs for receiving inventory against purchase orders.',
    toolCount: 7,
    tools: [
      'create_grn', 'get_grn_by_id', 'get_grns', 'update_grn',
      'create_grn_line', 'get_grn_line_by_id', 'get_grn_lines',
    ],
    patterns: ['PO-linked receiving', 'Line-item inspection'],
  },
  {
    key: 'delivery-challans',
    label: 'Delivery Challans',
    summary: 'Delivery challans for goods sent on approval, job work, or samples.',
    toolCount: 9,
    tools: [
      'create_delivery_challan', 'get_delivery_challan_by_id', 'get_delivery_challans',
      'get_all_delivery_challans', 'update_delivery_challan',
      'create_delivery_challan_line', 'get_delivery_challan_line_by_id', 'get_delivery_challan_lines',
      'create_delivery_challan_address',
    ],
    patterns: ['India e-Way Bill integration', 'Line and address management'],
  },
  {
    key: 'sales-credit-notes',
    label: 'Sales Credit Notes',
    summary: 'Credit notes against sales invoices for returns and adjustments.',
    toolCount: 7,
    tools: [
      'create_sales_credit_note', 'get_sales_credit_note_by_id', 'get_sales_credit_notes',
      'get_all_sales_credit_notes', 'update_sales_credit_note',
      'get_sales_credit_note_line_by_id', 'update_sales_credit_note_line',
    ],
    patterns: ['Invoice-linked credit', 'SCN-to-invoice linking'],
  },
  {
    key: 'purchase-credit-notes',
    label: 'Purchase Credit Notes',
    summary: 'Credit notes from vendors for purchase returns and bill adjustments.',
    toolCount: 7,
    tools: [
      'create_purchase_credit_note', 'get_purchase_credit_note_by_id',
      'get_purchase_credit_notes', 'get_all_purchase_credit_notes',
      'update_purchase_credit_note',
      'get_purchase_credit_note_line_by_id', 'update_purchase_credit_note_line',
    ],
    patterns: ['Vendor credit management', 'Bill adjustment'],
  },
  {
    key: 'customer-advances',
    label: 'Customer Advances',
    summary: 'Advance payments received from customers with scheduling, application, and refunds.',
    toolCount: 8,
    tools: [
      'create_customer_advance', 'get_all_customer_advances', 'update_customer_advance',
      'create_customer_advance_schedule', 'update_customer_advance_schedule',
      'create_customer_advance_refund',
    ],
    patterns: ['Advance-to-invoice application', 'Refund management', 'Recurring link'],
  },
  {
    key: 'vendor-prepayments',
    label: 'Vendor Prepayments',
    summary: 'Prepayments to vendors with scheduling, application against bills, and refunds.',
    toolCount: 8,
    tools: [
      'create_vendor_prepayment', 'get_all_vendor_prepayments', 'update_vendor_prepayment',
      'create_vendor_prepayment_schedule', 'update_vendor_prepayment_schedule',
      'create_vendor_prepayment_refund',
    ],
    patterns: ['Prepayment-to-bill application', 'Refund management', 'Recurring link'],
  },
  {
    key: 'payments',
    label: 'Payments',
    summary: 'Payment recording for invoices, bills, and standalone payments.',
    toolCount: 7,
    tools: [
      'create_payment', 'get_payment_by_id', 'get_payment_for_update',
      'get_payments', 'get_all_payments', 'update_payment',
      'find_payment_document',
    ],
    patterns: ['Multi-document payment', 'Payment document finder', 'Optimistic concurrency'],
  },
  {
    key: 'recurring-invoices',
    label: 'Recurring Invoices',
    summary: 'Invoice templates that auto-generate on a schedule.',
    toolCount: 10,
    tools: [
      'create_recurring_invoice_template', 'get_recurring_invoice_template_by_id',
      'get_recurring_invoice_templates', 'update_recurring_invoice_template',
      'create_recurring_invoice_line_item', 'get_recurring_invoice_line_item_by_id',
      'get_recurring_invoice_line_items', 'update_recurring_invoice_line_item',
      'create_recurring_invoice_attachment', 'get_recurring_invoice_attachment_by_id',
    ],
    patterns: ['Template + schedule model', 'Line items and attachments', 'Revenue forecasting'],
  },
  {
    key: 'recurring-bills',
    label: 'Recurring Bills',
    summary: 'Bill templates for recurring vendor charges.',
    toolCount: 6,
    tools: [
      'create_recurring_bill_template', 'get_recurring_bill_template_by_id',
      'get_recurring_bill_templates', 'update_recurring_bill_template',
      'get_recurring_bill_line_items', 'get_recurring_bill_attachments',
    ],
    patterns: ['Template + schedule model', 'Expense forecasting'],
  },
  {
    key: 'banking',
    label: 'Banking & Transactions',
    summary: 'Bank transaction import, categorization, grouping, and reconciliation.',
    toolCount: 8,
    tools: [
      'create_transaction', 'get_transaction_by_id', 'get_transactions',
      'get_all_transactions', 'get_grouped_transactions',
      'create_transaction_line_item', 'get_transaction_line_item_by_id',
      'update_categorization_iteration',
    ],
    patterns: ['AI-assisted categorization', 'Grouped transaction view', 'Iterative categorization'],
  },
  {
    key: 'transfers',
    label: 'Transfers',
    summary: 'Inter-account fund transfers.',
    toolCount: 4,
    tools: [
      'create_transfer', 'get_transfer_by_id', 'get_transfers', 'update_transfer',
    ],
    patterns: ['Bank-to-bank, bank-to-cash, petty cash'],
  },
  {
    key: 'journals',
    label: 'Journals',
    summary: 'Manual and AI-proposed journal entries.',
    toolCount: 3,
    tools: [
      'create_journal', 'get_journals', 'propose_journal_entry',
    ],
    patterns: ['AI journal proposal (propose then approve)', 'Manual journal entry'],
  },
  {
    key: 'chart-of-accounts',
    label: 'Chart of Accounts',
    summary: 'Account master — create, update, and browse the GL account tree.',
    toolCount: 5,
    tools: [
      'create_account', 'get_chart_of_accounts_by_id', 'get_charts_of_accounts',
      'update_account', 'get_books_draft',
    ],
    patterns: ['Hierarchical account tree', 'Country-specific default COA'],
  },
  {
    key: 'items',
    label: 'Items / Products',
    summary: 'Product and service catalog with inventory tracking and reorder alerts.',
    toolCount: 4,
    tools: [
      'create_item', 'get_item_by_id', 'get_items', 'update_item',
    ],
    patterns: ['Goods vs services', 'Reorder point tracking', 'Items-to-reorder query'],
  },
  {
    key: 'employees',
    label: 'Employees',
    summary: 'Employee records for expense claims, payroll integration, and TimeX sync.',
    toolCount: 5,
    tools: [
      'create_employee', 'get_employee_by_id', 'get_employees', 'update_employee',
      'get_employee_addresses',
    ],
    patterns: ['Expense claim association', 'TimeX payroll link'],
  },
  {
    key: 'expense-claims',
    label: 'Expense Claims & Receipts',
    summary: 'Employee expense claims with receipt attachments and approval workflows.',
    toolCount: 8,
    tools: [
      'create_expense_claim', 'get_expense_claim_by_id', 'get_expense_claims', 'update_expense_claim',
      'get_expense_receipt_by_id', 'get_expense_receipt_by_number', 'get_expense_receipts',
      'update_expense_receipt',
    ],
    patterns: ['Receipt OCR', 'Approval workflow', 'Number lookup'],
  },
  {
    key: 'projects',
    label: 'Projects',
    summary: 'Project-based cost and revenue tracking.',
    toolCount: 4,
    tools: [
      'create_project', 'get_project_by_id', 'get_projects', 'update_project',
    ],
    patterns: ['Project P&L', 'Profitability analysis'],
  },
  {
    key: 'classes',
    label: 'Classes',
    summary: 'Departmental or segment tagging for multi-dimensional reporting.',
    toolCount: 4,
    tools: [
      'create_class', 'get_class_by_id', 'get_classes', 'update_classes',
    ],
    patterns: ['Segment reporting', 'Transaction tagging'],
  },
  {
    key: 'locations',
    label: 'Locations',
    summary: 'Multi-location tracking for branches, warehouses, and outlets.',
    toolCount: 4,
    tools: [
      'create_location', 'get_location_by_id', 'get_locations', 'update_location',
    ],
    patterns: ['Location-based reporting', 'Inventory by location'],
  },
  {
    key: 'taxation',
    label: 'Taxation',
    summary: 'Tax rate and rule configuration per jurisdiction.',
    toolCount: 4,
    tools: [
      'create_taxation', 'get_taxation_by_id', 'get_taxations', 'update_taxation',
    ],
    patterns: ['GST/VAT/Sales tax', 'Multi-jurisdiction', 'Compound tax groups'],
  },
  {
    key: 'budgets',
    label: 'Budgets',
    summary: 'Budget creation and tracking against actuals.',
    toolCount: 3,
    tools: [
      'create_budgets', 'get_budgets', 'update_budgets',
    ],
    patterns: ['Period budgets', 'Budget vs actual variance'],
  },
  {
    key: 'comments',
    label: 'Comments',
    summary: 'Threaded comments on any document for collaboration.',
    toolCount: 4,
    tools: [
      'create_comment', 'get_comment_by_id', 'get_comments', 'update_comment',
    ],
    patterns: ['Document-scoped threads', 'Audit trail integration'],
  },
  {
    key: 'reports',
    label: 'Financial Reports',
    summary: 'Standard financial statements and analytical reports.',
    toolCount: 10,
    tools: [
      'get_aged_payables_report', 'get_aged_payables_summary',
      'get_aged_receivables_report', 'get_aged_receivables_summary',
      'get_trial_balance', 'get_general_ledgers', 'get_general_ledger_by_id',
      'get_recurring_revenue_forecast', 'get_recurring_expense_forecast',
    ],
    patterns: ['Balance sheet, P&L, cash flow, trial balance', 'Aged receivables/payables', 'Revenue/expense forecasting'],
  },
  {
    key: 'rfqs',
    label: 'RFQs',
    summary: 'Request for quotation workflow for procurement.',
    toolCount: 4,
    tools: [
      'create_rfq', 'get_rfq_by_id', 'get_rfqs', 'update_rfq',
    ],
    patterns: ['Vendor comparison', 'RFQ-to-PO conversion'],
  },
  {
    key: 'purchase-requests',
    label: 'Purchase Requests',
    summary: 'Internal purchase requisitions with approval routing.',
    toolCount: 5,
    tools: [
      'create_purchase_request', 'get_purchase_request_by_id', 'get_purchase_requests',
      'create_purchase_request_lines', 'update_purchase_request_lines',
    ],
    patterns: ['Requisition approval', 'PR-to-PO conversion'],
  },
  {
    key: 'linked-transactions',
    label: 'Linked Transactions',
    summary: 'Cross-document links for bill-to-invoice matching and credit allocation.',
    toolCount: 4,
    tools: [
      'create_linked_transaction', 'get_linked_transaction_by_id',
      'create_linked_scn_invoice', 'get_linked_scn_invoice_by_id',
    ],
    patterns: ['Invoice-to-bill linking', 'Credit note application'],
  },
  {
    key: 'pending-bills',
    label: 'Pending Bills',
    summary: 'Bills awaiting processing or approval.',
    toolCount: 1,
    tools: ['list_pending_bills'],
    patterns: ['Approval queue', 'Cash flow planning'],
  },
];

export const MCP_TOOL_TOTAL = MCP_TOOL_DOMAINS.reduce((sum, d) => sum + d.toolCount, 0);
export const MCP_DOMAIN_COUNT = MCP_TOOL_DOMAINS.length;

// ---------------------------------------------------------------------------
// REST API resources
// ---------------------------------------------------------------------------

export type ApiScope =
  | 'accounting' | 'accounting:read' | 'accounting:write'
  | 'sales' | 'sales:read' | 'sales:write'
  | 'purchases' | 'purchases:read' | 'purchases:write'
  | 'contacts' | 'contacts:read' | 'contacts:write'
  | 'banking' | 'banking:read' | 'banking:write'
  | 'payments' | 'payments:read' | 'payments:write'
  | 'reports:read'
  | 'inventory' | 'inventory:read' | 'inventory:write'
  | 'fixedassets' | 'fixedassets:read' | 'fixedassets:write'
  | 'settings' | 'settings:read' | 'settings:write'
  | 'recurring' | 'recurring:read' | 'recurring:write'
  | 'webhooks' | 'webhooks:read' | 'webhooks:write';

export type ApiOperation = 'List' | 'Create' | 'Update' | 'Delete' | 'Restore' | 'Get by ID';

export interface ApiResource {
  name: string;
  operations: ApiOperation[];
  scope: ApiScope;
  category: string;
}

export const API_RESOURCES: ApiResource[] = [
  // Accounting
  { name: 'account', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'accounting', category: 'Accounting' },
  { name: 'journal', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'accounting', category: 'Accounting' },
  { name: 'books', operations: ['List'], scope: 'accounting:read', category: 'Accounting' },
  { name: 'cashbook', operations: ['List'], scope: 'accounting:read', category: 'Accounting' },
  { name: 'generalLedger', operations: ['List', 'Get by ID'], scope: 'accounting:read', category: 'Accounting' },

  // Reports
  { name: 'balanceSheet', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'profitLoss', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'cashFlow', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'trialBalance', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'grossProfit', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'revenueByCustomer', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'agedPayables', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'agedPayablesSummary', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'agedReceivables', operations: ['List'], scope: 'reports:read', category: 'Reports' },
  { name: 'agedReceivablesSummary', operations: ['List'], scope: 'reports:read', category: 'Reports' },

  // Sales
  { name: 'invoice', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'invoiceLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'invoiceAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'sales', category: 'Sales' },
  { name: 'invoiceLinkedBill', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'quote', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'quoteLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'salesOrder', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'salesOrderLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'deliveryChallan', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'deliveryChallanLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'deliveryChallanAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'sales', category: 'Sales' },
  { name: 'salesCreditNote', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'salesCreditNoteLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'linkedSalesCreditNoteInvoice', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'sales:read', category: 'Sales' },
  { name: 'linkedTransaction', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'customerAdvance', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'customerAdvanceSchedule', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'customerAdvanceRefund', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'sales', category: 'Sales' },
  { name: 'customerAdvanceApplication', operations: ['List', 'Get by ID'], scope: 'sales:read', category: 'Sales' },
  { name: 'customerAdvanceRecurringLink', operations: ['List'], scope: 'sales:read', category: 'Sales' },

  // Purchases
  { name: 'bill', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'billLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'billAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseOrder', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseOrderLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseOrderAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseCreditNote', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseCreditNoteLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'goodReceiptNotes', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'goodReceiptNoteLine', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'vendorPrepayment', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'vendorPrepaymentSchedule', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'vendorPrepaymentRefund', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'vendorPrepaymentApplication', operations: ['List', 'Get by ID'], scope: 'purchases:read', category: 'Purchases' },
  { name: 'vendorPrepaymentRecurringLink', operations: ['List'], scope: 'purchases:read', category: 'Purchases' },
  { name: 'rfq', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseRequest', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'purchaseRequestLine', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'approvalRule', operations: ['List', 'Create', 'Delete'], scope: 'purchases', category: 'Purchases' },
  { name: 'expenseClaim', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'purchases', category: 'Purchases' },
  { name: 'expenseReceipt', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'purchases', category: 'Purchases' },

  // Contacts
  { name: 'customer', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'customerAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'contacts', category: 'Contacts' },
  { name: 'customerContactPersons', operations: ['List', 'Create', 'Update', 'Delete'], scope: 'contacts', category: 'Contacts' },
  { name: 'customerBalance', operations: ['List', 'Get by ID'], scope: 'contacts:read', category: 'Contacts' },
  { name: 'customerGroup', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'customerCreditCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'customerDebitCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'customers', operations: ['List'], scope: 'contacts:read', category: 'Contacts' },
  { name: 'vendor', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'vendorAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'contacts', category: 'Contacts' },
  { name: 'vendorContactPersons', operations: ['List', 'Create', 'Update', 'Delete'], scope: 'contacts', category: 'Contacts' },
  { name: 'vendorBalance', operations: ['List', 'Get by ID'], scope: 'contacts:read', category: 'Contacts' },
  { name: 'vendorGroup', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'vendorCreditCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'vendorDebitCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'lead', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'employee', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'employeeAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'contacts', category: 'Contacts' },
  { name: 'employeeCreditCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'employeeDebitCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'businessOwner', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'ownerAddress', operations: ['List', 'Create', 'Update', 'Delete', 'Restore'], scope: 'contacts', category: 'Contacts' },
  { name: 'ownerCreditCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'ownerDebitCard', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },
  { name: 'ownerLoanAccounts', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'contacts', category: 'Contacts' },

  // Banking
  { name: 'transaction', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'banking', category: 'Banking' },
  { name: 'transactionLine', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'banking', category: 'Banking' },
  { name: 'transactionCategorizationIteration', operations: ['Update'], scope: 'banking:write', category: 'Banking' },
  { name: 'transfer', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'banking', category: 'Banking' },
  { name: 'accountsByPayee', operations: ['List'], scope: 'banking:read', category: 'Banking' },
  { name: 'reconcile-period', operations: ['List', 'Create', 'Update'], scope: 'banking', category: 'Banking' },

  // Payments
  { name: 'payment', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'payments', category: 'Payments' },

  // Inventory
  { name: 'item', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'inventory', category: 'Inventory' },

  // Fixed Assets
  { name: 'fixedAsset', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetAttachment', operations: ['Update', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetDisposal', operations: ['List', 'Create', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetGroup', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetSurvey', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetTimingDifference', operations: ['List', 'Create', 'Update', 'Get by ID'], scope: 'fixedassets', category: 'Fixed Assets' },
  { name: 'assetTransfer', operations: ['List', 'Create', 'Delete', 'Restore'], scope: 'fixedassets', category: 'Fixed Assets' },

  // Settings
  { name: 'taxation', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'settings', category: 'Settings' },
  { name: 'class', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'settings', category: 'Settings' },
  { name: 'location', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'settings', category: 'Settings' },
  { name: 'project', operations: ['List', 'Create', 'Update', 'Delete', 'Restore', 'Get by ID'], scope: 'settings', category: 'Settings' },
  { name: 'budget', operations: ['List', 'Create', 'Update'], scope: 'settings', category: 'Settings' },
  { name: 'comment', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'settings', category: 'Settings' },
  { name: 'document-sequence-numbers', operations: ['List'], scope: 'settings:read', category: 'Settings' },

  // Recurring
  { name: 'recurringInvoice', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'recurring', category: 'Recurring' },
  { name: 'recurringInvoiceLineItem', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'recurring', category: 'Recurring' },
  { name: 'recurringInvoiceAttachment', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'recurring', category: 'Recurring' },
  { name: 'recurringInvoiceLog', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'recurring', category: 'Recurring' },
  { name: 'recurringBill', operations: ['List', 'Create', 'Update', 'Delete', 'Get by ID'], scope: 'recurring', category: 'Recurring' },

  // Webhooks
  { name: 'webhooks', operations: ['List', 'Create', 'Update', 'Delete'], scope: 'webhooks', category: 'Webhooks' },
];

export const API_RESOURCE_COUNT = API_RESOURCES.length;
export const API_OPERATION_COUNT = API_RESOURCES.reduce(
  (sum, r) => sum + r.operations.length,
  0,
);

// ---------------------------------------------------------------------------
// Unique OAuth scopes
// ---------------------------------------------------------------------------

export const OAUTH_SCOPES: Array<{ scope: string; description: string }> = [
  { scope: 'accounting:read', description: 'Read chart of accounts, journals, general ledger, cashbook' },
  { scope: 'accounting:write', description: 'Create/update accounts and journals' },
  { scope: 'sales:read', description: 'Read invoices, quotes, sales orders, delivery challans, credit notes, advances' },
  { scope: 'sales:write', description: 'Create/update sales documents' },
  { scope: 'purchases:read', description: 'Read bills, POs, GRNs, credit notes, prepayments, expense claims, RFQs' },
  { scope: 'purchases:write', description: 'Create/update purchase documents' },
  { scope: 'contacts:read', description: 'Read customers, vendors, employees, leads, business owners' },
  { scope: 'contacts:write', description: 'Create/update contacts and groups' },
  { scope: 'banking:read', description: 'Read bank transactions, transfers, payee accounts, reconciliation periods' },
  { scope: 'banking:write', description: 'Create/update transactions, transfers, categorization iterations' },
  { scope: 'payments:read', description: 'Read payments' },
  { scope: 'payments:write', description: 'Create/update payments' },
  { scope: 'reports:read', description: 'Read financial reports (P&L, balance sheet, cash flow, trial balance, aged)' },
  { scope: 'inventory:read', description: 'Read items/products' },
  { scope: 'inventory:write', description: 'Create/update items' },
  { scope: 'fixedassets:read', description: 'Read fixed assets, groups, disposals, surveys, transfers' },
  { scope: 'fixedassets:write', description: 'Create/update fixed asset records' },
  { scope: 'settings:read', description: 'Read taxation, classes, locations, projects, budgets, comments' },
  { scope: 'settings:write', description: 'Create/update settings records' },
  { scope: 'recurring:read', description: 'Read recurring invoice/bill templates and logs' },
  { scope: 'recurring:write', description: 'Create/update recurring templates' },
  { scope: 'webhooks:read', description: 'Read webhook subscriptions' },
  { scope: 'webhooks:write', description: 'Create/update webhook subscriptions' },
];

// ---------------------------------------------------------------------------
// Catalog metadata
// ---------------------------------------------------------------------------

export const AUTHENTICATED_SURFACE_META = {
  title: 'HelloBooks Authenticated Surface',
  description:
    'The authenticated MCP and REST API surfaces that power Munimji AI, third-party integrations, and agentic accounting workflows. OAuth 2.0 protected, company-scoped.',
  mcpEndpoint: 'mcp.hellobooks.ai',
  apiBasePattern: '/public/v1/orgs/{org}/entities/{entity}/{resource}',
  authMethod: 'OAuth 2.0 token (marketplace_app audience)',
  developerPortal: 'https://developer.hellobooks.ai',
  apiDocs: 'https://developer.hellobooks.ai/docs/overview',
};
