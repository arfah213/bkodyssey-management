import { CalendarRange } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../lib/cn'
import { formatDate } from '../../lib/format'
import { Button } from './button'
import { Calendar, type DateRange } from './calendar'
import { ResponsivePicker } from './date-picker'
import { controlBox, useFieldControl } from './field'

export type { DateRange }

/** First tap sets the start, second the end; a day before the start begins again. */
export const nextRange = (range: DateRange, iso: string): DateRange =>
  !range.from || range.to || iso < range.from ? { from: iso, to: null } : { from: range.from, to: iso }

type PanelProps = { value: DateRange; onValueChange: (range: DateRange) => void; onDone?: () => void; autoFocus?: boolean }

export function DateRangePanel({ value, onValueChange, onDone, autoFocus }: PanelProps) {
  return (
    <div>
      <p className="m-0 px-2 pb-1 text-secondary text-muted" aria-live="polite">
        {value.from ? `${formatDate(value.from)} to ${value.to ? formatDate(value.to) : '…'}` : 'Pick a start date'}
      </p>
      <Calendar range={value} autoFocus={autoFocus} onSelect={(iso) => onValueChange(nextRange(value, iso))} />
      <div className="mt-2 flex gap-2">
        <Button size="sm" block variant="ghost" onClick={() => onValueChange({ from: null, to: null })}>
          Clear
        </Button>
        <Button size="sm" block disabled={!value.to} onClick={onDone}>
          Done
        </Button>
      </div>
    </div>
  )
}

type Props = {
  value: DateRange
  onValueChange: (range: DateRange) => void
  disabled?: boolean
  invalid?: boolean
  'aria-label'?: string
  'data-force'?: string
}

export function DateRangePicker({ value, onValueChange, disabled, invalid, ...rest }: Props) {
  const [open, setOpen] = useState(false)
  const field = useFieldControl(invalid)
  const label = value.from && value.to ? `${formatDate(value.from)} to ${formatDate(value.to)}` : 'Pick a date range'
  return (
    <ResponsivePicker
      open={open}
      onOpenChange={setOpen}
      title={rest['aria-label'] ?? field.label ?? 'Date range'}
      trigger={
        <button
          type="button"
          disabled={disabled}
          className={cn(controlBox(field.invalid, disabled), 'h-12 justify-between text-left lg:h-11', !value.to && 'text-subtle')}
          {...field.aria}
          {...rest}
        >
          <span className="truncate">{label}</span>
          <CalendarRange size={18} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      }
    >
      <DateRangePanel value={value} onValueChange={onValueChange} onDone={() => setOpen(false)} autoFocus />
    </ResponsivePicker>
  )
}
