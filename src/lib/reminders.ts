// The Reminders rules of PLAN.md section 5. Pure: rows in, items out.
import { addDays, format } from 'date-fns'
import { daysUntil } from './dates'
import { formatRs, fromISODate, toISODate } from './format'
import type { ProjectStage } from './project-rules'
import { projectTitle } from './project-rules'

// In the order that breaks ties between items due the same day.
export const reminderTypes = ['delivery', 'payment', 'shoot', 'product', 'revision', 'follow-up'] as const
export type ReminderType = (typeof reminderTypes)[number]

export const typeLabels: Record<ReminderType, string> = {
  delivery: 'Delivery due',
  payment: 'Payment pending',
  product: 'Product not received',
  'follow-up': 'Follow-up',
  revision: 'Revisions open',
  shoot: 'Shoot',
}

export const buckets = ['overdue', 'today', 'tomorrow', 'week', 'later'] as const
export type Bucket = (typeof buckets)[number]
export const bucketLabels: Record<Bucket, string> = { overdue: 'Overdue', today: 'Today', tomorrow: 'Tomorrow', week: 'This week', later: 'Later' }

/** A `project_overview` row with its `project_reminder_facts`. */
export type ReminderRow = {
  id: string
  client_id: string
  client_name: string | null
  title: string | null
  created_at: string | null
  stage: ProjectStage
  is_active: boolean | null
  is_billable: boolean | null
  balance: number | null
  delivery_due_on: string | null
  delivered_on: string | null
  product_status: 'not_needed' | 'awaiting' | 'received' | 'returned'
  product_expected_on: string | null
  follow_up_on: string | null
  shoot_on: string | null
  last_script_sent_on: string | null
  open_revisions: number | null
  oldest_open_revision_on: string | null
  oldest_open_revision_details: string | null
}

export type ReminderItem = {
  id: string
  type: ReminderType
  project_id: string
  client_id: string
  client_name: string
  project_title: string
  due: string
  label: string
  amount?: number
  bucket: Bucket
  relative: string
}

const shift = (iso: string, days: number) => toISODate(addDays(fromISODate(iso), days))

export function bucketOf(due: string, today: string): Bucket {
  const days = daysUntil(due, today)
  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  if (days === 1) return 'tomorrow'
  return days <= 6 ? 'week' : 'later'
}

/** "2 days late", "Today", "Tomorrow", "Fri 19 Dec", "3 Jan". */
export function relativeDay(due: string, today: string): string {
  const days = daysUntil(due, today)
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return format(fromISODate(due), days <= 6 ? 'EEE d MMM' : 'd MMM')
}

function sentAgo(sent: string, today: string) {
  const days = -daysUntil(sent, today)
  if (days <= 0) return 'script sent today'
  return `script sent ${days} ${days === 1 ? 'day' : 'days'} ago`
}

type Draft = { type: ReminderType; due: string; label: string; amount?: number }

function itemsFor(p: ReminderRow, followUpAfterDays: number, today: string): Draft[] {
  const items: Draft[] = []
  // The one rule that outlives the job: money still owed on finished work.
  if (p.is_billable && (p.balance ?? 0) > 0) {
    items.push({ type: 'payment', due: p.delivered_on ?? p.delivery_due_on ?? today, label: `${formatRs(p.balance)} pending`, amount: p.balance! })
  }
  if (!p.is_active) return items

  if (!p.delivered_on && p.delivery_due_on) items.push({ type: 'delivery', due: p.delivery_due_on, label: 'Delivery due' })

  if (p.product_status === 'awaiting') items.push({ type: 'product', due: p.product_expected_on ?? today, label: 'Product not received' })

  if (p.stage === 'script_sent' || p.stage === 'negotiating') {
    const fromScript = p.last_script_sent_on ? shift(p.last_script_sent_on, followUpAfterDays) : null
    const due = p.follow_up_on ?? fromScript
    const label = p.last_script_sent_on ? `Follow up (${sentAgo(p.last_script_sent_on, today)})` : due ? 'Follow up' : 'No follow-up date'
    items.push({ type: 'follow-up', due: due ?? today, label })
  }

  const open = p.open_revisions ?? 0
  if (open > 0) {
    const details = p.oldest_open_revision_details?.trim()
    const label = open > 1 ? `${open} revisions open` : details ? `Revision: ${details}` : '1 revision open'
    items.push({ type: 'revision', due: p.oldest_open_revision_on ? shift(p.oldest_open_revision_on, 2) : today, label })
  }

  // Never overdue: once the day has passed there is nothing left to do about it.
  if (p.shoot_on && p.shoot_on >= today) items.push({ type: 'shoot', due: p.shoot_on, label: 'Shoot' })

  return items
}

export function buildReminders(rows: ReminderRow[], followUpAfterDays: number, today: string): ReminderItem[] {
  const byClient = new Map<string, ReminderRow[]>()
  for (const row of rows) byClient.set(row.client_id, [...(byClient.get(row.client_id) ?? []), row])

  const items = rows.flatMap((p) =>
    itemsFor(p, followUpAfterDays, today).map((draft) => ({
      ...draft,
      id: `${draft.type}:${p.id}`,
      project_id: p.id,
      client_id: p.client_id,
      client_name: p.client_name ?? '',
      project_title: projectTitle(p, byClient.get(p.client_id)!),
      bucket: bucketOf(draft.due, today),
      relative: relativeDay(draft.due, today),
    })),
  )
  return items.sort(
    (a, b) =>
      a.due.localeCompare(b.due) ||
      reminderTypes.indexOf(a.type) - reminderTypes.indexOf(b.type) ||
      a.client_name.localeCompare(b.client_name) ||
      a.id.localeCompare(b.id),
  )
}

/** The Today card: three counts and a second line. */
export function todayCounts(items: ReminderItem[]) {
  const count = (test: (i: ReminderItem) => boolean) => items.filter(test).length
  return {
    deliveries: count((i) => i.type === 'delivery' && i.bucket === 'today'),
    overdue: count((i) => i.bucket === 'overdue'),
    payments: count((i) => i.type === 'payment' && (i.bucket === 'today' || i.bucket === 'overdue')),
    followUps: count((i) => i.type === 'follow-up' && i.bucket === 'today'),
    shoots: count((i) => i.type === 'shoot' && i.bucket === 'today'),
  }
}

export const upNext = (items: ReminderItem[], limit = 5) => items.filter((i) => i.bucket !== 'overdue').slice(0, limit)

/** `?type=delivery,payment`. Unknown values are ignored; none selected means all. */
export const parseTypes = (value: string | null) => reminderTypes.filter((t) => value?.split(',').includes(t))
