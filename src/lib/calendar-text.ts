// Greeting and the Home month switcher.
import { addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import { fromISODate, toISODate } from './format'

export function greeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** A month is its first day, yyyy-MM-dd. */
export const monthOf = (iso: string) => toISODate(startOfMonth(fromISODate(iso)))
export const shiftMonth = (month: string, by: number) => toISODate(addMonths(fromISODate(month), by))
export const monthLabel = (month: string) => format(fromISODate(month), 'MMMM yyyy')
export const monthRange = (month: string) => ({ from: month, to: toISODate(endOfMonth(fromISODate(month))) })
/** There is nothing to show after the current month. */
export const canGoForward = (month: string, today: string) => month < monthOf(today)
