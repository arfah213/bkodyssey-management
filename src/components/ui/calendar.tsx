import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'
import { fromISODate, toISODate } from '../../lib/format'
import { IconButton } from './button'

export type DateRange = { from: string | null; to: string | null }

type Props = {
  /** Selected day, or a range. Values are yyyy-MM-dd. */
  selected?: string | null
  range?: DateRange
  onSelect: (iso: string) => void
  autoFocus?: boolean
  /** /dev/ui only: show hover, pressed or focus on given days. */
  forceDays?: Record<string, string>
}

const monday = { weekStartsOn: 1 } as const

export function Calendar({ selected, range, onSelect, autoFocus, forceDays }: Props) {
  const anchor = selected ?? range?.from
  const [cursor, setCursor] = useState(() => (anchor ? fromISODate(anchor) : new Date()))
  const grid = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(Boolean(autoFocus))
  const today = new Date()

  const days: Date[] = []
  for (let d = startOfWeek(startOfMonth(cursor), monday); d <= endOfWeek(endOfMonth(cursor), monday); d = addDays(d, 1)) days.push(d)

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus()
  }, [cursor])

  const onKeyDown = (e: KeyboardEvent) => {
    const steps: Record<string, () => Date> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      Home: () => startOfWeek(cursor, monday),
      End: () => endOfWeek(cursor, monday),
      PageUp: () => addMonths(cursor, -1),
      PageDown: () => addMonths(cursor, 1),
    }
    const step = steps[e.key]
    if (!step) return
    e.preventDefault()
    moveFocus.current = true
    setCursor(step())
  }

  return (
    <div className="mx-auto w-full max-w-[322px] p-1">
      <div className="flex items-center justify-between">
        <IconButton icon={ChevronLeft} label="Previous month" onClick={() => setCursor(addMonths(cursor, -1))} />
        <p className="display m-0 text-body" aria-live="polite">
          {format(cursor, 'MMMM yyyy')}
        </p>
        <IconButton icon={ChevronRight} label="Next month" onClick={() => setCursor(addMonths(cursor, 1))} />
      </div>
      <div className="grid grid-cols-7 text-center text-label text-muted" aria-hidden="true">
        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div ref={grid} role="grid" aria-label={format(cursor, 'MMMM yyyy')} className="grid grid-cols-7 gap-y-0.5" onKeyDown={onKeyDown}>
        {days.map((day) => {
          const iso = toISODate(day)
          const isEnd = iso === selected || iso === range?.from || iso === range?.to
          const inRange = Boolean(range?.from && range.to && iso > range.from && iso < range.to)
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              data-force={forceDays?.[iso]}
              tabIndex={isSameDay(day, cursor) ? 0 : -1}
              aria-selected={isEnd || inRange}
              aria-label={format(day, 'EEEE, d MMMM yyyy')}
              aria-current={isSameDay(day, today) ? 'date' : undefined}
              onClick={() => {
                setCursor(day)
                onSelect(iso)
              }}
              className={cn(
                'flex aspect-square min-h-11 w-full items-center justify-center rounded-control border p-0 text-body',
                isEnd ? 'border-fg bg-fg font-medium text-surface' : cn('hov:bg-hover prs:bg-pressed', inRange && '!rounded-none bg-pressed'),
                !isEnd && (isSameDay(day, today) ? 'border-fg' : 'border-transparent'),
                !isEnd && !isSameMonth(day, cursor) && 'text-subtle',
              )}
            >
              {format(day, 'd')}
            </button>
          )
        })}
      </div>
    </div>
  )
}
