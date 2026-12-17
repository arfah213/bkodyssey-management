import { Minus, Plus } from 'lucide-react'
import { cn } from '../../lib/cn'
import { IconButton } from './button'
import { useFieldControl } from './field'

type Props = {
  value: number
  onValueChange: (value: number) => void
  /** No cap when omitted. */
  max?: number
  format?: (value: number, max?: number) => string
  min?: number
  disabled?: boolean
  invalid?: boolean
  loading?: boolean
  label: string
  'data-force'?: string
}

export function Stepper({ value, onValueChange, max = Infinity, format = (v, m) => (m === Infinity ? String(v) : `${v} of ${m}`), min = 0, disabled, invalid, loading, label, 'data-force': force }: Props) {
  const field = useFieldControl(invalid)
  const set = (next: number) => onValueChange(Math.min(max, Math.max(min, next)))
  return (
    <div
      id={field.aria.id}
      role="group"
      aria-label={label}
      aria-describedby={field.aria['aria-describedby']}
      className={cn('inline-flex items-center gap-1 self-start rounded-control hair bg-surface p-1', field.invalid ? 'border-danger' : 'border-line')}
    >
      <IconButton icon={Minus} label="One less" data-force={force} disabled={disabled || loading || value <= min} onClick={() => set(value - 1)} />
      <output className="min-w-20 text-center text-body" aria-live="polite">
        {format(value, max)}
      </output>
      <IconButton icon={Plus} label="One more" loading={loading} disabled={disabled || value >= max} onClick={() => set(value + 1)} />
    </div>
  )
}
