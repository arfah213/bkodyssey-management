// Invented data for the report tests and the sample files. Not used by the app.
import { tableNames, type BackupData } from './backup'
import type { ReportData, ReportProject } from './build-report'
import type { Range } from './ranges'

export const fixtureRange: Range = { from: '2026-12-01', to: '2026-12-31' }
export const fixtureSettings = { business_name: 'Bkodyssey Studios', report_footer: 'Thank you for reading.' }

const project = (id: string, client: string, title: string, values: Partial<ReportProject>): ReportProject => ({
  id,
  client_id: `c-${client}`,
  client_name: client,
  title,
  created_at: '2026-01-01T00:00:00+00:00',
  stage: 'accepted',
  package_id: null,
  ad_count: 2,
  inquiry_on: null,
  deal_locked_on: null,
  delivered_on: null,
  net_price: 40000,
  paid_total: 0,
  balance: 40000,
  payment_status: 'unpaid',
  is_billable: true,
  ...values,
})

export const fixtureData = (): ReportData => ({
  summary: {
    inquiries: 1, scripts_sent: 1, accepted: 1, refused: 1, conversion: 0.5,
    delivered: 1, delivered_on_time: 1, delivered_late: 0, delivered_no_due: 0,
    collected: 35000, outstanding_now: 97500, active_now: 3,
  },
  projects: [
    project('p1', 'Ayesha Khan', 'Delivered in range', { stage: 'delivered', delivered_on: '2026-12-12', deal_locked_on: '2026-11-20', package_id: 'k1', paid_total: 25000, balance: 15000, payment_status: 'advance_paid' }),
    project('p2', 'Bilal Ahmed', 'Locked in range', { deal_locked_on: '2026-12-05', inquiry_on: '2026-11-25', net_price: 60000, paid_total: 10000, balance: 50000, payment_status: 'advance_paid' }),
    project('p3', 'Sana Malik', 'Asked in range', { stage: 'inquiry', inquiry_on: '2026-12-01', net_price: null, balance: null, payment_status: 'no_price', is_billable: false }),
    // Outside the range, but still owed money.
    project('p4', 'Usman Sheikh', 'Old but unpaid', { stage: 'completed', inquiry_on: '2026-08-01', delivered_on: '2026-09-01', net_price: 32500, balance: 32500 }),
  ],
  payments: [
    { id: 'm2', project_id: 'p1', paid_on: '2026-12-09', kind: 'partial', method: 'jazzcash', reference: 'TXN-204', amount: 25000 },
    { id: 'm1', project_id: 'p2', paid_on: '2026-12-02', kind: 'advance', method: 'bank_transfer', reference: 'TXN-201', amount: 10000 },
  ],
  packages: [{ id: 'k1', name: 'Starter, 2 reels' }],
})

export function fixtureBackup(): BackupData {
  const stamp = '2026-12-01T05:00:00.000000+00:00'
  const row = (id: string, values: Record<string, unknown>) => ({ id, owner_id: 'u', created_at: stamp, updated_at: stamp, ...values })
  const tables = Object.fromEntries(tableNames.map((name) => [name, []])) as unknown as BackupData['tables']
  tables.clients = [row('c1', { name: 'Ayesha Khan', business_name: 'Khan Foods', phone: '0300 0000 001' })]
  tables.packages = [row('k1', { name: 'Starter, 2 reels', ad_count: 2, price: 40000, is_active: true })]
  tables.projects = [row('p1', { client_id: 'c1', title: 'Delivered in range', package_id: 'k1', ad_types: ['Reel', 'Story'], stage: 'delivered', total_price: 40000, discount: 0, ads_uniform: true, ad_count: 2, delivered_on: '2026-12-12' })]
  tables.project_ads = [row('a1', { project_id: 'p1', position: 1, title: 'Ad 1', duration_sec: 30, price: 20000 })]
  tables.scripts = [row('s1', { project_id: 'p1', version: 1, body: 'Open on the shop front.', file_path: 'u/p1/a.pdf', file_name: 'script.pdf', sent_on: '2026-12-03' })]
  tables.payments = [row('m1', { project_id: 'p1', amount: 25000, paid_on: '2026-12-09', kind: 'partial', method: 'jazzcash', reference: 'TXN-204' })]
  tables.revisions = [row('r1', { project_id: 'p1', requested_on: '2026-12-13', details: 'Shorten the intro', done_on: null })]
  tables.app_settings = [row('s', { follow_up_after_days: 3, business_name: 'Bkodyssey Studios', theme: 'system', last_backup_at: null })]
  return { tables, sizes: new Map([['u/p1/a.pdf', 2048]]) }
}
