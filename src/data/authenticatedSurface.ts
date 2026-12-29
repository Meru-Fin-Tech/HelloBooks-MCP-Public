/**
 * Authenticated surface catalog: what sits behind OAuth, described publicly.
 * No credentials, internal hostnames or customer data.
 *
 *   1. Authenticated MCP: a hand-kept list of tool names. This repo has no copy
 *      of that server's `tools/list`, so nothing here can prove the list is
 *      current. Describe only what the named tools show, and never type a count.
 *   2. REST API: derived from the generated OpenAPI snapshot in
 *      `developerApi.json`, so it moves whenever
 *      `scripts/sync-developer-reference.mjs` refreshes that file.
 */
import reference from './developerApi.json' with { type: 'json' };
import referenceMeta from './developerApiMeta.json' with { type: 'json' };

// ---------------------------------------------------------------------------
// MCP tool domains
// ---------------------------------------------------------------------------

export interface McpToolDomain {
  key: string;
  label: string;
  summary: string;
  tools: string[];
}

export const MCP_TOOL_DOMAINS: McpToolDomain[] = [
  {
    key: 'customers',
    label: 'Customers',
    summary: 'Customers with their addresses, contact persons, balances and groups.',
    tools: [
      'create_customer', 'get_customer_by_id', 'get_customers', 'update_customer',
      'get_customer_addresses', 'update_customer_address',
      'create_customer_contact_person', 'get_customer_contact_persons', 'update_customer_contact_person',
      'get_customer_balance_by_id', 'get_customer_balances',
      'create_customer_group', 'get_customer_groups', 'update_customer_group',
    ],
  },
  {
    key: 'vendors',
    label: 'Vendors',
    summary: 'Vendors with their addresses, contact persons, balances and groups.',
    tools: [
      'create_vendor', 'get_vendor_by_id', 'get_vendors', 'update_vendor',
      'get_vendor_addresses', 'update_vendor_address',
      'get_vendor_contact_persons', 'update_vendor_contact_person',
      'get_vendor_balance_by_id',
      'create_vendor_group', 'get_vendor_groups', 'update_vendor_group',
    ],
  },
  {
    key: 'invoices',
    label: 'Invoices (Sales)',
    summary: 'Sales invoices with line items, addresses and lookup by number.',
    tools: [
      'create_invoice', 'get_invoice_by_id', 'get_invoice_by_number', 'get_invoices', 'update_invoice',
      'get_invoice_line_by_id', 'get_invoice_lines', 'update_invoice_line',
      'create_invoice_address', 'update_invoice_address',
    ],
  },
  {
    key: 'bills',
    label: 'Bills (Purchases)',
    summary: 'Purchase bills with line items, addresses, and update-ready fetches.',
    tools: [
      'create_bill', 'get_bill_by_id', 'get_bill_for_update', 'get_bills', 'update_bill',
      'get_bill_line_by_id', 'get_bill_lines', 'update_bill_line',
      'create_bill_address', 'update_bill_address',
    ],
  },
  {
    key: 'quotes',
    label: 'Quotes',
    summary: 'Sales quotes with line items and quote-to-sales-order conversion.',
    tools: [
      'create_quote', 'get_quote_by_id', 'get_quotes', 'update_quote',
      'get_quote_line_by_id', 'get_quote_lines',
      'convert_quote_to_sales_order',
    ],
  },
  {
    key: 'sales-orders',
    label: 'Sales Orders',
    summary: 'Sales orders with line items.',
    tools: [
      'create_sales_order', 'get_sales_order_by_id', 'get_sales_orders', 'update_sales_order',
      'get_sales_order_line_by_id', 'get_sales_order_lines',
    ],
  },
  {
    key: 'purchase-orders',
    label: 'Purchase Orders',
    summary: 'Purchase orders with line items, addresses, and number lookup.',
    tools: [
      'create_purchase_order', 'get_purchase_order_by_id', 'get_purchase_order_by_number',
      'get_purchase_orders', 'update_purchase_order',
      'get_purchase_order_line_by_id', 'get_purchase_order_lines',
      'update_purchase_order_line', 'get_purchase_order_addresses',
    ],
  },
  {
    key: 'grns',
    label: 'Goods Receipt Notes',
    summary: 'Goods receipt notes with line items.',
    tools: [
      'create_grn', 'get_grn_by_id', 'get_grns', 'update_grn',
      'create_grn_line', 'get_grn_line_by_id', 'get_grn_lines',
    ],
  },
  {
    key: 'delivery-challans',
    label: 'Delivery Challans',
    summary: 'Delivery challans with line items and addresses.',
    tools: [
      'create_delivery_challan', 'get_delivery_challan_by_id', 'get_delivery_challans',
      'get_all_delivery_challans', 'update_delivery_challan',
      'create_delivery_challan_line', 'get_delivery_challan_line_by_id', 'get_delivery_challan_lines',
      'create_delivery_challan_address',
    ],
  },
  {
    key: 'sales-credit-notes',
    label: 'Sales Credit Notes',
    summary: 'Credit notes issued to customers, with line items.',
    tools: [
      'create_sales_credit_note', 'get_sales_credit_note_by_id', 'get_sales_credit_notes',
      'get_all_sales_credit_notes', 'update_sales_credit_note',
      'get_sales_credit_note_line_by_id', 'update_sales_credit_note_line',
    ],
  },
  {
    key: 'purchase-credit-notes',
    label: 'Purchase Credit Notes',
    summary: 'Credit notes received from vendors, with line items.',
    tools: [
      'create_purchase_credit_note', 'get_purchase_credit_note_by_id',
      'get_purchase_credit_notes', 'get_all_purchase_credit_notes',
      'update_purchase_credit_note',
      'get_purchase_credit_note_line_by_id', 'update_purchase_credit_note_line',
    ],
  },
  {
    key: 'customer-advances',
    label: 'Customer Advances',
    summary: 'Advance payments received from customers, with schedules and refunds.',
    tools: [
      'create_customer_advance', 'get_all_customer_advances', 'update_customer_advance',
      'create_customer_advance_schedule', 'update_customer_advance_schedule',
      'create_customer_advance_refund',
    ],
  },
  {
    key: 'vendor-prepayments',
    label: 'Vendor Prepayments',
    summary: 'Prepayments made to vendors, with schedules and refunds.',
    tools: [
      'create_vendor_prepayment', 'get_all_vendor_prepayments', 'update_vendor_prepayment',
      'create_vendor_prepayment_schedule', 'update_vendor_prepayment_schedule',
      'create_vendor_prepayment_refund',
    ],
  },
  {
    key: 'payments',
    label: 'Payments',
    summary: 'Record, look up and update payments, and find the document a payment belongs to.',
    tools: [
      'create_payment', 'get_payment_by_id', 'get_payment_for_update',
      'get_payments', 'get_all_payments', 'update_payment',
      'find_payment_document',
    ],
  },
  {
    key: 'recurring-invoices',
    label: 'Recurring Invoices',
    summary: 'Recurring invoice templates with line items and attachments.',
    tools: [
      'create_recurring_invoice_template', 'get_recurring_invoice_template_by_id',
      'get_recurring_invoice_templates', 'update_recurring_invoice_template',
      'create_recurring_invoice_line_item', 'get_recurring_invoice_line_item_by_id',
      'get_recurring_invoice_line_items', 'update_recurring_invoice_line_item',
      'create_recurring_invoice_attachment', 'get_recurring_invoice_attachment_by_id',
    ],
  },
  {
    key: 'recurring-bills',
    label: 'Recurring Bills',
    summary: 'Recurring bill templates with line items and attachments.',
    tools: [
      'create_recurring_bill_template', 'get_recurring_bill_template_by_id',
      'get_recurring_bill_templates', 'update_recurring_bill_template',
      'get_recurring_bill_line_items', 'get_recurring_bill_attachments',
    ],
  },
  {
    key: 'banking',
    label: 'Banking & Transactions',
    summary: 'Bank transactions, transaction line items, grouping and categorization.',
    tools: [
      'create_transaction', 'get_transaction_by_id', 'get_transactions',
      'get_all_transactions', 'get_grouped_transactions',
      'create_transaction_line_item', 'get_transaction_line_item_by_id',
      'update_categorization_iteration',
    ],
  },
  {
    key: 'transfers',
    label: 'Transfers',
    summary: 'Transfers between accounts.',
    tools: [
      'create_transfer', 'get_transfer_by_id', 'get_transfers', 'update_transfer',
    ],
  },
  {
    key: 'journals',
    label: 'Journals',
    summary: 'Create and list journals, and propose a journal entry.',
    tools: [
      'create_journal', 'get_journals', 'propose_journal_entry',
    ],
  },
  {
    key: 'chart-of-accounts',
    label: 'Chart of Accounts',
    summary: 'Accounts in the chart of accounts, and the books draft.',
    tools: [
      'create_account', 'get_chart_of_accounts_by_id', 'get_charts_of_accounts',
      'update_account', 'get_books_draft',
    ],
  },
  {
    key: 'items',
    label: 'Items / Products',
    summary: 'Products and services.',
    tools: [
      'create_item', 'get_item_by_id', 'get_items', 'update_item',
    ],
  },
  {
    key: 'employees',
    label: 'Employees',
    summary: 'Employee records and addresses.',
    tools: [
      'create_employee', 'get_employee_by_id', 'get_employees', 'update_employee',
      'get_employee_addresses',
    ],
  },
  {
    key: 'expense-claims',
    label: 'Expense Claims & Receipts',
    summary: 'Employee expense claims and expense receipts.',
    tools: [
      'create_expense_claim', 'get_expense_claim_by_id', 'get_expense_claims', 'update_expense_claim',
      'get_expense_receipt_by_id', 'get_expense_receipt_by_number', 'get_expense_receipts',
      'update_expense_receipt',
    ],
  },
  {
    key: 'projects',
    label: 'Projects',
    summary: 'Projects.',
    tools: [
      'create_project', 'get_project_by_id', 'get_projects', 'update_project',
    ],
  },
  {
    key: 'classes',
    label: 'Classes',
    summary: 'Classes for tagging transactions.',
    tools: [
      'create_class', 'get_class_by_id', 'get_classes', 'update_classes',
    ],
  },
  {
    key: 'locations',
    label: 'Locations',
    summary: 'Business locations.',
    tools: [
      'create_location', 'get_location_by_id', 'get_locations', 'update_location',
    ],
  },
  {
    key: 'taxation',
    label: 'Taxation',
    summary: 'Tax rates.',
    tools: [
      'create_taxation', 'get_taxation_by_id', 'get_taxations', 'update_taxation',
    ],
  },
  {
    key: 'budgets',
    label: 'Budgets',
    summary: 'Budgets.',
    tools: [
      'create_budgets', 'get_budgets', 'update_budgets',
    ],
  },
  {
    key: 'comments',
    label: 'Comments',
    summary: 'Comments.',
    tools: [
      'create_comment', 'get_comment_by_id', 'get_comments', 'update_comment',
    ],
  },
  {
    key: 'reports',
    label: 'Financial Reports',
    summary: 'Trial balance, general ledger, aged receivables and payables, and recurring revenue and expense forecasts.',
    tools: [
      'get_aged_payables_report', 'get_aged_payables_summary',
      'get_aged_receivables_report', 'get_aged_receivables_summary',
      'get_trial_balance', 'get_general_ledgers', 'get_general_ledger_by_id',
      'get_recurring_revenue_forecast', 'get_recurring_expense_forecast',
    ],
  },
  {
    key: 'rfqs',
    label: 'RFQs',
    summary: 'Requests for quotation.',
    tools: [
      'create_rfq', 'get_rfq_by_id', 'get_rfqs', 'update_rfq',
    ],
  },
  {
    key: 'purchase-requests',
    label: 'Purchase Requests',
    summary: 'Purchase requests and their lines.',
    tools: [
      'create_purchase_request', 'get_purchase_request_by_id', 'get_purchase_requests',
      'create_purchase_request_lines', 'update_purchase_request_lines',
    ],
  },
  {
    key: 'linked-transactions',
    label: 'Linked Transactions',
    summary: 'Links between transactions, and between sales credit notes and invoices.',
    tools: [
      'create_linked_transaction', 'get_linked_transaction_by_id',
      'create_linked_scn_invoice', 'get_linked_scn_invoice_by_id',
    ],
  },
  {
    key: 'pending-bills',
    label: 'Pending Bills',
    summary: 'List pending bills.',
    tools: ['list_pending_bills'],
  },
];

export const MCP_TOOL_TOTAL = MCP_TOOL_DOMAINS.reduce((sum, d) => sum + d.tools.length, 0);
export const MCP_DOMAIN_COUNT = MCP_TOOL_DOMAINS.length;

// ---------------------------------------------------------------------------
// REST API resources
// ---------------------------------------------------------------------------

export const API_CATEGORIES = [
  'Accounting', 'Banking', 'Bookkeeping drafts', 'Comments', 'Contacts', 'Fixed assets',
  'Inventory', 'Payment methods', 'Payments', 'Payroll', 'Projects', 'Purchases',
  'Reports', 'Sales', 'Service', 'Webhooks',
] as const;
export type ApiCategory = (typeof API_CATEGORIES)[number];

/** OAuth scope domain -> category. An unmapped domain throws at start-up. */
const CATEGORY_BY_SCOPE_DOMAIN: Record<string, ApiCategory> = {
  accounting: 'Accounting', banking: 'Banking', book: 'Bookkeeping drafts', comments: 'Comments',
  contacts: 'Contacts', fixedassets: 'Fixed assets', inventory: 'Inventory',
  paymentmethods: 'Payment methods', payments: 'Payments', payroll: 'Payroll',
  projects: 'Projects', purchases: 'Purchases', reports: 'Reports', sales: 'Sales',
  webhooks: 'Webhooks',
};

export interface ApiResource {
  name: string;
  category: ApiCategory;
  path: string;
  operations: string[];
  /** Narrowest scopes covering every operation. Empty means any valid token. */
  scopes: string[];
}

interface SpecOperation {
  summary: string;
  'x-hellobooks-required-scopes'?: string[];
}

/** Company routes are /orgs/{..}/entities/{..}/<resource>; the rest are /<resource>. */
const COMPANY_PREFIX_SEGMENTS = 4;

const STANDARD_VERBS: Record<string, string> = {
  List: 'List', Create: 'Create', Update: 'Update', Delete: 'Delete', Restore: 'Restore', Fetch: 'Get by ID',
};

/** "Fetch invoice by id" -> "Get by ID"; one-off routes keep their own summary. */
function operationLabel(summary: string, tail: string): string {
  const verb = STANDARD_VERBS[summary.split(' ')[0]];
  return verb && ['', '{id}', 'restore'].includes(tail) ? verb : summary;
}

function buildApiResources(): ApiResource[] {
  const paths = reference.paths as unknown as Record<string, Record<string, SpecOperation>>;
  const byName = new Map<string, ApiResource>();
  for (const [path, item] of Object.entries(paths)) {
    const segments = path.split('/').slice(1);
    const at = segments[0] === 'orgs' ? COMPANY_PREFIX_SEGMENTS : 0;
    const name = segments[at];
    const tail = segments.slice(at + 1).join('/');
    for (const [method, operation] of Object.entries(item)) {
      if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
      const scopes = operation['x-hellobooks-required-scopes'] ?? [];
      let resource = byName.get(name);
      if (!resource) {
        const domain = scopes[0]?.split(':')[0];
        const category = domain ? CATEGORY_BY_SCOPE_DOMAIN[domain] : 'Service';
        if (!category) throw new Error(`authenticatedSurface: no category for scope domain "${domain}"`);
        resource = { name, category, path: `/${segments.slice(0, at + 1).join('/')}`, operations: [], scopes: [] };
        byName.set(name, resource);
      }
      resource.operations.push(operationLabel(operation.summary, tail));
      for (const scope of scopes) if (!resource.scopes.includes(scope)) resource.scopes.push(scope);
    }
  }
  return [...byName.values()].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
}

export const API_RESOURCES: readonly ApiResource[] = buildApiResources();
export const API_RESOURCE_COUNT = API_RESOURCES.length;
export const API_OPERATION_COUNT = API_RESOURCES.reduce((sum, r) => sum + r.operations.length, 0);

const oauthFlow = reference.components.securitySchemes.marketplaceOAuth2.flows.authorizationCode;

export const OAUTH_SCOPES: ReadonlyArray<{ scope: string; description: string }> =
  Object.entries(oauthFlow.scopes).map(([scope, description]) => ({ scope, description }));

// ---------------------------------------------------------------------------
// Catalog metadata
// ---------------------------------------------------------------------------

export const AUTHENTICATED_SURFACE_META = {
  title: 'HelloBooks authenticated surface',
  description: 'The MCP and REST API surfaces behind HelloBooks sign-in. Access is OAuth 2.0 and scoped to one company.',
  mcpEndpoint: 'mcp.hellobooks.ai',
  mcpNote:
    'Tool names are a published snapshot, not a live listing. After signing in, use the server\'s own tools/list as the authority.',
  apiBaseUrl: 'https://api.hellobooks.ai/public/v1',
  authMethod: 'OAuth 2.0 authorization code; the token is bound to one company',
  authorizationUrl: oauthFlow.authorizationUrl,
  tokenUrl: oauthFlow.tokenUrl,
  scopeNote:
    'Request the narrowest scopes. book:read and book:write are bundles that grant every read or every write scope.',
  webhookNote:
    'Webhook subscriptions can be managed and tested, but the API reference states that business events are not yet delivered automatically. Do not design around event callbacks without confirming with HelloBooks.',
  apiReferenceImportedAt: referenceMeta.importedAt,
  developerPortal: 'https://developer.hellobooks.ai',
  apiDocs: referenceMeta.documentation,
};
