// Turns the fetched rows into the one object the PDF and Excel builders share.
import { labelOf, paymentKinds, paymentMethods } from '../constants'
import { projectTitle, type ProjectStage } from '../project-rules'
import { inRange, rangeLabel, type Range } from './ranges'
import { paymentStatusLabels, stageLabels, type Tone, stageTones, paymentStatusTones, type PaymentStatusKey } from './words'

/** As `period_summary` returns it. Nothing here is ever worked out again. */
export type PeriodSummary = {
  inquiries: number
  scripts_sent: number
  accepted: number
  refused: number
  conversion: number | null
  delivered: number
  delivered_on_time: number
  delivered_late: number
  delivered_no_due: number
  collected: number
  outstanding_now: number
  active_now: number
}

export type ReportProject = {
  id: string
  client_id: string
  client_name: string | null
  title: string | null
  created_at: string | null
  stage: ProjectStage
  package_id: string | null
  ad_count: number | null
  inquiry_on: string | null
  deal_locked_on: string | null
  delivered_on: string | null
  net_price: number | null
  paid_total: number | null
  balance: number | null
  payment_status: string | null
  is_billable: boolean | null
}

export type ReportPayment = {
  id: string
  project_id: string
  paid_on: string | null
  kind: string | null
  method: string | null
  reference: string | null
  amount: number
}

export type ReportData = {
  summary: PeriodSummary
  /** Every project; the builder picks the rows each table needs. */
  projects: ReportProject[]
  /** Payments already limited to the range by the query. */
  payments: ReportPayment[]
  packages: Array<{ id: string; name: string }>
}

export type SummaryItem = { label: string; value: number | null; kind: 'count' | 'money' | 'percent' }
export type Word = { text: string; tone: Tone }

export type ReportModel = {
  businessName: string
  footer: string
  range: Range
  rangeText: string
  createdAt: Date
  summary: SummaryItem[]
  projects: Array<{
    client: string
    project: string
    package: string
    ads: number | null
    stage: Word
    inquiry: string | null
    locked: string | null
    delivered: string | null
    net: number | null
    paid: number
    balance: number | null
  }>
  projectTotals: { net: number; paid: number; balance: number }
  payments: Array<{ date: string | null; client: string; project: string; kind: string; method: string; reference: string; amount: number }>
  paymentsTotal: number
  outstanding: Array<{ client: string; project: string; stage: Word; status: Word; net: number | null; paid: number; balance: number }>
  outstandingTotals: { net: number; paid: number; balance: number }
}

/** Added in paisa, so long columns don't drift. */
export const sum = (values: Array<number | null>) => values.reduce<number>((total, v) => total + Math.round((v ?? 0) * 100), 0) / 100

export function summaryItems(s: PeriodSummary): SummaryItem[] {
  const count = (label: string, value: number): SummaryItem => ({ label, value, kind: 'count' })
  return [
    count('Inquiries', s.inquiries),
    count('Scripts sent', s.scripts_sent),
    count('Accepted', s.accepted),
    count('Refused', s.refused),
    { label: 'Conversion', value: s.conversion, kind: 'percent' },
    count('Delivered', s.delivered),
    count('On time', s.delivered_on_time),
    count('Late', s.delivered_late),
    count('No due date', s.delivered_no_due),
    { label: 'Collected', value: s.collected, kind: 'money' },
    { label: 'Outstanding now', value: s.outstanding_now, kind: 'money' },
    count('Active projects now', s.active_now),
  ]
}

const stageWord = (stage: ProjectStage): Word => ({ text: stageLabels[stage], tone: stageTones[stage] })

export function buildReport(data: ReportData, range: Range, settings: { business_name: string | null; report_footer: string | null }, createdAt: Date): ReportModel {
  const byClient = new Map<string, ReportProject[]>()
  for (const p of data.projects) byClient.set(p.client_id, [...(byClient.get(p.client_id) ?? []), p])
  const title = (p: ReportProject) => projectTitle(p, byClient.get(p.client_id)!)
  const byId = new Map(data.projects.map((p) => [p.id, p]))
  const packageName = new Map(data.packages.map((p) => [p.id, p.name]))
  const names = (a: ReportProject, b: ReportProject) => (a.client_name ?? '').localeCompare(b.client_name ?? '') || title(a).localeCompare(title(b))

  // A project is listed if it was asked about, agreed or delivered in the range.
  const listed = data.projects
    .map((p) => ({ p, latest: [p.inquiry_on, p.deal_locked_on, p.delivered_on].filter((d) => inRange(d, range)).sort().at(-1) }))
    .filter((x) => x.latest)
    .sort((a, b) => b.latest!.localeCompare(a.latest!) || names(a.p, b.p))
  const projects = listed.map(({ p }) => ({
    client: p.client_name ?? '',
    project: title(p),
    package: p.package_id ? (packageName.get(p.package_id) ?? '') : 'Custom',
    ads: p.ad_count,
    stage: stageWord(p.stage),
    inquiry: p.inquiry_on,
    locked: p.deal_locked_on,
    delivered: p.delivered_on,
    net: p.net_price,
    paid: p.paid_total ?? 0,
    balance: p.balance,
  }))

  const payments = [...data.payments]
    .sort((a, b) => (a.paid_on ?? '').localeCompare(b.paid_on ?? '') || a.id.localeCompare(b.id))
    .map((m) => {
      const p = byId.get(m.project_id)
      return {
        date: m.paid_on,
        client: p?.client_name ?? '',
        project: p ? title(p) : '',
        kind: labelOf(paymentKinds, m.kind),
        method: labelOf(paymentMethods, m.method),
        reference: m.reference ?? '',
        amount: m.amount,
      }
    })

  // Money owed now, whatever the range.
  const outstanding = data.projects
    .filter((p) => p.is_billable && (p.balance ?? 0) > 0)
    .sort((a, b) => b.balance! - a.balance! || names(a, b))
    .map((p) => {
      const status = (p.payment_status ?? 'no_price') as PaymentStatusKey
      return {
        client: p.client_name ?? '',
        project: title(p),
        stage: stageWord(p.stage),
        status: { text: paymentStatusLabels[status], tone: paymentStatusTones[status] },
        net: p.net_price,
        paid: p.paid_total ?? 0,
        balance: p.balance!,
      }
    })

  const totals = (rows: Array<{ net: number | null; paid: number; balance: number | null }>) => ({
    net: sum(rows.map((r) => r.net)),
    paid: sum(rows.map((r) => r.paid)),
    balance: sum(rows.map((r) => r.balance)),
  })

  return {
    businessName: settings.business_name || 'Bkodyssey',
    footer: settings.report_footer ?? '',
    range,
    rangeText: rangeLabel(range),
    createdAt,
    summary: summaryItems(data.summary),
    projects,
    projectTotals: totals(projects),
    payments,
    paymentsTotal: sum(payments.map((p) => p.amount)),
    outstanding,
    outstandingTotals: totals(outstanding),
  }
}
