// `date` columns are calendar days (yyyy-MM-dd) in the device's local time.
// Everything here parses them as local days, never as UTC instants.
import { differenceInCalendarDays } from 'date-fns'
import { formatDate, fromISODate, toISODate } from './format'

export const todayISO = (now = new Date()) => toISODate(now)

export const daysUntil = (iso: string, today = todayISO()) => differenceInCalendarDays(fromISODate(iso), fromISODate(today))

/** "Today", "Tomorrow", "2 days late" for a due date; the date itself when further out. */
export function dueLabel(iso: string, today = todayISO()): string {
  const days = daysUntil(iso, today)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  if (days < 0) return `${-days} ${days === -1 ? 'day' : 'days'} late`
  return formatDate(iso)
}

/** For timestamps such as last activity, shown as the local calendar day. */
export function activityLabel(timestamp: string, now = new Date()): string {
  const days = differenceInCalendarDays(now, new Date(timestamp))
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return formatDate(toISODate(new Date(timestamp)))
}

/** The distance to a due date in words: "in 14 days", "Today", "2 days late". */
export function countdown(iso: string, today = todayISO()): string {
  const days = daysUntil(iso, today)
  return days > 1 ? `in ${days} days` : dueLabel(iso, today)
}
