// Writes src/lib/database.types.ts from a compact column spec that mirrors the SQL.
// Replace with `supabase gen types` once a project exists.
import { writeFileSync } from 'node:fs'

const E = (n) => `Database['public']['Enums']['${n}']`
// [name, type, flags]  n = nullable, d = has default (optional on insert), g = generated (read only)
const base = [['id', 'string', 'd'], ['owner_id', 'string', 'd'], ['created_at', 'string', 'd'], ['updated_at', 'string', 'd']]
const s = (name) => [name, 'string', 'nd']
const num = (name) => [name, 'number', 'nd']
const fk = (table, col, ref) => ({ name: `${table}_${col}_owner_id_fkey`, cols: [col, 'owner_id'], ref })

const tables = {
  clients: { cols: [['name', 'string', ''], ...['business_name', 'phone', 'whatsapp', 'email', 'instagram', 'city', 'notes'].map(s), ['phone_search', 'string', 'ng']] },
  packages: { cols: [['name', 'string', ''], s('description'), num('ad_count'), num('price'), ['is_active', 'boolean', 'd']] },
  projects: {
    cols: [
      ['client_id', 'string', ''], s('title'), s('package_id'), s('requirement'), ['ad_types', 'string[]', 'nd'], ['platforms', 'string[]', 'nd'],
      num('ad_count'), s('ad_duration'), ['stage', E('project_stage'), 'd'], s('refusal_reason'), s('inquiry_on'), s('deal_locked_on'),
      s('follow_up_on'), s('shoot_on'), s('delivery_due_on'), s('delivered_on'), ['product_status', E('product_status'), 'd'],
      s('product_expected_on'), s('product_received_on'), s('product_returned_on'), ['ads_delivered', 'number', 'd'],
      num('total_price'), num('discount'), s('notes'),
      ['ads_uniform', 'boolean', 'd'], num('ad_duration_sec'), num('ad_unit_price'), s('refused_on'),
    ],
    rels: [fk('projects', 'client_id', 'clients'), fk('projects', 'package_id', 'packages')],
  },
  project_ads: {
    cols: [['project_id', 'string', ''], num('position'), s('title'), s('ad_type'), s('platform'), num('duration_sec'), num('price'), s('delivered_on'), s('notes')],
    rels: [fk('project_ads', 'project_id', 'projects')],
  },
  scripts: {
    // version is filled by a trigger, so it is optional on insert.
    cols: [['project_id', 'string', ''], ['version', 'number', 'd'], ...['body', 'file_path', 'file_name', 'sent_on', 'notes'].map(s)],
    rels: [fk('scripts', 'project_id', 'projects')],
  },
  payments: {
    cols: [['project_id', 'string', ''], ['amount', 'number', ''], s('paid_on'), ['kind', E('payment_kind'), 'nd'], ['method', E('payment_method'), 'nd'], s('reference'), s('notes')],
    rels: [fk('payments', 'project_id', 'projects')],
  },
  revisions: { cols: [['project_id', 'string', ''], s('requested_on'), s('details'), s('done_on')], rels: [fk('revisions', 'project_id', 'projects')] },
  app_settings: { cols: [['follow_up_after_days', 'number', 'd'], s('last_backup_at'), s('business_name'), s('report_footer'), ['theme', "'system' | 'light' | 'dark'", 'd'],
    s('invoice_brand_name'), s('invoice_tagline'), ['invoice_includes', 'string[]', 'd'], s('invoice_responsibility'),
    s('invoice_payment_method'), s('invoice_account_name'), s('invoice_account_number'), s('invoice_footer')] },
  invoices: {
    cols: [
      ['number', 'string', ''], s('client_id'), s('project_id'), ['issued_on', 'string', 'd'], ['status', "'issued' | 'void'", 'd'],
      ['bill_to', 'string', ''], s('brand_name'), s('tagline'), ['discount', 'number', 'd'], ['includes', 'string[]', 'd'],
      s('responsibility'), s('payment_method'), s('account_name'), s('account_number'), s('footer'),
    ],
    rels: [fk('invoices', 'client_id', 'clients'), fk('invoices', 'project_id', 'projects')],
  },
  invoice_items: {
    cols: [['invoice_id', 'string', ''], ['position', 'number', ''], s('description'), s('details'), ['qty', 'number', ''], ['rate', 'number', ''], ['amount', 'number', 'ng']],
    rels: [fk('invoice_items', 'invoice_id', 'invoices')],
  },
}

const enums = {
  project_stage: ['inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed', 'refused', 'cancelled'],
  product_status: ['not_needed', 'awaiting', 'received', 'returned'],
  payment_kind: ['advance', 'partial', 'final'],
  payment_method: ['cash', 'bank_transfer', 'jazzcash', 'easypaisa', 'cheque', 'card', 'other'],
}

const block = (cols, kind) => cols.filter(([, , f]) => kind === 'Row' || !f.includes('g')).map(([n, t, f]) => {
  const type = f.includes('n') ? `${t} | null` : t
  const optional = kind === 'Update' || (kind === 'Insert' && (f.includes('d') || f.includes('n')))
  return `          ${n}${optional ? '?' : ''}: ${type}`
}).join('\n')

const rel = (r) => `          {
            foreignKeyName: '${r.name}'
            columns: [${r.cols.map((c) => `'${c}'`).join(', ')}]
            isOneToOne: false
            referencedRelation: '${r.ref}'
            referencedColumns: ['id', 'owner_id']
          },`

const tableSrc = Object.entries(tables).map(([name, t]) => {
  const cols = [...base, ...t.cols]
  return `      ${name}: {
${['Row', 'Insert', 'Update'].map((k) => `        ${k}: {\n${block(cols, k)}\n        }`).join('\n')}
        Relationships: ${t.rels ? `[\n${t.rels.map(rel).join('\n')}\n        ]` : '[]'}
      }`
}).join('\n')

// Postgres reports view columns as nullable, the same way `supabase gen types` does.
const view = [
  ...base, ...tables.projects.cols,
  ['client_name', 'string', ''], ['client_business_name', 'string', ''], num('net_price'), num('paid_total'), num('balance'),
  ['payment_status', "'no_price' | 'unpaid' | 'advance_paid' | 'paid'", ''], num('delivery_progress'), num('open_revisions'), ['is_active', 'boolean', ''], ['is_billable', 'boolean', ''],
]
const clientView = [
  ...base, ...tables.clients.cols,
  num('active_projects'), num('total_projects'), num('balance_due'), s('last_activity_at'), ['all_refused', 'boolean', ''],
]
const invoiceView = [...base, ...tables.invoices.cols, num('subtotal'), num('total'), num('item_count')]
const viewRow = (cols) => cols.map(([n, t]) => `          ${n}: ${t} | null`).join('\n')

writeFileSync('src/lib/database.types.ts', `// Hand-written to match supabase/migrations/ (generated by scripts/gen-types.mjs).
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
${tableSrc}
    }
    Views: {
      project_overview: {
        Row: {
${viewRow(view)}
        }
        Relationships: []
      }
      project_reminder_facts: {
        Row: {
          project_id: string | null
          last_script_sent_on: string | null
          open_revisions: number | null
          oldest_open_revision_on: string | null
          oldest_open_revision_details: string | null
        }
        Relationships: []
      }
      invoice_overview: {
        Row: {
${viewRow(invoiceView)}
        }
        Relationships: []
      }
      client_overview: {
        Row: {
${viewRow(clientView)}
        }
        Relationships: []
      }
    }
    Functions: {
      set_ads_mode: { Args: { p_project: string; p_uniform: boolean }; Returns: undefined }
      mark_project_delivered: { Args: { p_project: string; p_all_ads: boolean; p_set_stage: boolean }; Returns: Database['public']['Tables']['projects']['Row'] }
      period_summary: { Args: { p_from: string; p_to: string }; Returns: Json }
      create_invoice: { Args: { p: Json }; Returns: Database['public']['Views']['invoice_overview']['Row'] }
      update_invoice: { Args: { p_id: string; p: Json }; Returns: Database['public']['Views']['invoice_overview']['Row'] }
      void_invoice: { Args: { p_id: string }; Returns: Database['public']['Views']['invoice_overview']['Row'] }
      save_project_ads: { Args: { p_project: string; p_rows: Json }; Returns: Database['public']['Tables']['project_ads']['Row'][] }
    }
    Enums: {
${Object.entries(enums).map(([n, v]) => `      ${n}: ${v.map((x) => `'${x}'`).join(' | ')}`).join('\n')}
    }
    CompositeTypes: { [_ in never]: never }
  }
}
`)
console.log('src/lib/database.types.ts written')
