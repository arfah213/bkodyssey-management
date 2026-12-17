import { Check } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useFieldControl } from './field'
import type { Option } from './select'

export const chip = (selected: boolean, invalid?: boolean) =>
  cn(
    'inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full hair px-4 text-body select-none transition-colors duration-150 lg:h-9',
    'disabled:opacity-45 disabled:pointer-events-none prs:scale-[0.97]',
    selected
      ? 'border-fg bg-fg text-surface hov:opacity-90'
      : cn('bg-surface text-fg hov:bg-[color-mix(in_srgb,var(--text)_5%,var(--surface))]', invalid ? 'border-danger' : 'border-line'),
  )

type Props = {
  options: Option[]
  value: string[]
  onValueChange: (value: string[]) => void
  disabled?: boolean
  invalid?: boolean
  'aria-label'?: string
  'data-force'?: string
}

export function MultiSelectChips({ options, value, onValueChange, disabled, invalid, 'data-force': force, ...rest }: Props) {
  const field = useFieldControl(invalid)
  return (
    <div id={field.aria.id} role="group" aria-labelledby={field.labelId} aria-describedby={field.aria['aria-describedby']} className="flex flex-wrap gap-2" {...rest}>
      {options.map((option, i) => {
        const selected = value.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={selected}
            data-force={i === 0 ? force : undefined}
            className={chip(selected, field.invalid)}
            onClick={() => onValueChange(selected ? value.filter((v) => v !== option.value) : [...value, option.value])}
          >
            {selected && <Check size={16} strokeWidth={1.75} aria-hidden="true" />}
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
