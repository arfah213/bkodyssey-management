// "Export everything": one sheet per table with every column, plus Files and Read me.
import type { Database } from '../database.types'
import type { CellType, Column, Sheet, Value } from './xlsx'

type Tables = Database['public']['Tables']
export type TableName = keyof Tables

// Every column of every table, in the database's order. A test compares this with the SQL.
const base: Array<[string, CellType]> = [['id', 'text'], ['owner_id', 'text'], ['created_at', 'datetime'], ['updated_at', 'datetime']]
const texts = (...names: string[]): Array<[string, CellType]> => names.map((n) => [n, 'text'])
const dates = (...names: string[]): Array<[string, CellType]> => names.map((n) => [n, 'date'])
const money = (...names: string[]): Array<[string, CellType]> => names.map((n) => [n, 'money'])
const ints = (...names: string[]): Array<[string, CellType]> => names.map((n) => [n, 'int'])

export const tableColumns: Record<TableName, Array<[string, CellType]>> = {
  clients: [...base, ...texts('name', 'business_name', 'phone', 'whatsapp', 'email', 'instagram', 'city', 'notes', 'phone_search')],
  packages: [...base, ...texts('name', 'description'), ...ints('ad_count'), ...money('price'), ['is_active', 'bool']],
  projects: [
    ...base,
    ...texts('client_id', 'title', 'package_id', 'requirement', 'ad_types', 'platforms'),
    ...ints('ad_count'),
    ...texts('ad_duration', 'stage', 'refusal_reason'),
    ...dates('inquiry_on', 'deal_locked_on', 'follow_up_on', 'shoot_on', 'delivery_due_on', 'delivered_on'),
    ...texts('product_status'),
    ...dates('product_expected_on', 'product_received_on', 'product_returned_on'),
    ...ints('ads_delivered'),
    ...money('total_price', 'discount'),
    ...texts('notes'),
    ['ads_uniform', 'bool'],
    ...ints('ad_duration_sec'),
    ...money('ad_unit_price'),
    ...dates('refused_on'),
  ],
  project_ads: [...base, ...texts('project_id'), ...ints('position'), ...texts('title', 'ad_type', 'platform'), ...ints('duration_sec'), ...money('price'), ...dates('delivered_on'), ...texts('notes')],
  scripts: [...base, ...texts('project_id'), ...ints('version'), ...texts('body', 'file_path', 'file_name'), ...dates('sent_on'), ...texts('notes')],
  payments: [...base, ...texts('project_id'), ...money('amount'), ...dates('paid_on'), ...texts('kind', 'method', 'reference', 'notes')],
  revisions: [...base, ...texts('project_id'), ...dates('requested_on'), ...texts('details'), ...dates('done_on')],
  app_settings: [
    ...base,
    ...ints('follow_up_after_days'),
    ['last_backup_at', 'datetime'],
    ...texts('business_name', 'report_footer', 'theme'),
    ...texts('invoice_brand_name', 'invoice_tagline', 'invoice_includes', 'invoice_responsibility', 'invoice_payment_method', 'invoice_account_name', 'invoice_account_number', 'invoice_footer'),
  ],
  invoices: [
    ...base,
    ...texts('number', 'client_id', 'project_id'),
    ...dates('issued_on'),
    ...texts('status', 'bill_to', 'brand_name', 'tagline'),
    ...money('discount'),
    ...texts('includes', 'responsibility', 'payment_method', 'account_name', 'account_number', 'footer'),
  ],
  invoice_items: [...base, ...texts('invoice_id'), ...ints('position'), ...texts('description', 'details'), ['qty', 'number'], ...money('rate', 'amount')],
}
export const tableNames = Object.keys(tableColumns) as TableName[]

export type Row = Record<string, unknown>
export type BackupData = {
  tables: Record<TableName, Row[]>
  /** File sizes by storage path, where Storage gave one. */
  sizes: Map<string, number>
}

const cell = (value: unknown): Value => (Array.isArray(value) ? value.join(', ') : (value as Value))

export function backupSheets({ tables, sizes }: BackupData, createdAt: Date): Sheet[] {
  const sheets: Sheet[] = tableNames.map((name) => ({
    name,
    columns: tableColumns[name].map(([header, type]): Column => ({ header, type })),
    rows: tables[name].map((row) => tableColumns[name].map(([column]) => cell(row[column]))),
  }))

  const projects = new Map(tables.projects.map((p) => [p.id, p]))
  const clients = new Map(tables.clients.map((c) => [c.id, c.name]))
  const files = tables.scripts
    .filter((s) => s.file_path)
    .map((s): Value[] => {
      const project = projects.get(s.project_id)
      return [s.file_path as string, s.file_name as string, sizes.get(s.file_path as string) ?? null, (clients.get(project?.client_id) as string) ?? '', (project?.title as string) ?? '', s.project_id as string]
    })
  sheets.push({
    name: 'Files',
    columns: [{ header: 'path', type: 'text', width: 60 }, { header: 'name', type: 'text' }, { header: 'size in bytes', type: 'int', width: 16 }, { header: 'client', type: 'text' }, { header: 'project', type: 'text' }, { header: 'project_id', type: 'text' }],
    rows: files,
  })

  return [
    {
      name: 'Read me',
      columns: [{ header: 'Bkodyssey backup', type: 'text', width: 34 }, { header: ' ', type: 'text', width: 40 }],
      rows: [
        ['Exported (UTC)', createdAt.toISOString().slice(0, 16).replace('T', ' ')],
        ['All times in this file are UTC.', ''],
        ['Script files are not included. They stay in Supabase Storage.', ''],
        ['Sheet', 'Rows'],
        ...sheets.map((s): Value[] => [s.name, String(s.rows.length)]),
      ],
    },
    ...sheets,
  ]
}
