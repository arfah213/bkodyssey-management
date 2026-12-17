// Report date ranges (PLAN.md section 5). Both ends are included.
import { differenceInCalendarDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { formatDate, fromISODate, toISODate } from '../format'

export type Preset = 'week' | 'month' | 'last-month' | 'custom'
export type Range = { from: string; to: string }
export const MAX_DAYS = 366

export const presetLabels: Record<Preset, string> = { week: 'This week', month: 'This month', 'last-month': 'Last month', custom: 'Custom' }

/** Built from the device's local today. Custom has no dates of its own. */
export function presetRange(preset: Exclude<Preset, 'custom'>, today: string): Range {
  const now = fromISODate(today)
  if (preset === 'week') {
    const monday = { weekStartsOn: 1 } as const
    return { from: toISODate(startOfWeek(now, monday)), to: toISODate(endOfWeek(now, monday)) }
  }
  const month = preset === 'month' ? now : subMonths(now, 1)
  return { from: toISODate(startOfMonth(month)), to: toISODate(endOfMonth(month)) }
}

export function customProblem(from: string, to: string): string | null {
  if (to < from) return "The end date can't be before the start date."
  if (differenceInCalendarDays(fromISODate(to), fromISODate(from)) + 1 > MAX_DAYS) return `Choose ${MAX_DAYS} days or fewer.`
  return null
}

export const rangeLabel = ({ from, to }: Range) => `${formatDate(from)} – ${formatDate(to)}`
export const reportFileName = ({ from, to }: Range, extension: 'pdf' | 'xlsx') => `Bkodyssey-Report-${from}_to_${to}.${extension}`
export const backupFileName = (today: string) => `Bkodyssey-Backup-${today}.xlsx`
export const inRange = (iso: string | null | undefined, { from, to }: Range) => Boolean(iso && iso >= from && iso <= to)
