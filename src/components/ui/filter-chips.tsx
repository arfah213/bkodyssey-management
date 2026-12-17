import { cn } from '../../lib/cn'
import { chip } from './multi-select-chips'

export type FilterOption = { value: string; label: string; count?: number; disabled?: boolean; force?: string }

type Props = { options: FilterOption[]; value: string[]; onValueChange: (value: string[]) => void; 'aria-label': string }

/** Multi-select filters with counts. Scrolls sideways on phones. */
export function FilterChips({ options, value, onValueChange, ...rest }: Props) {
  return (
    <div role="group" className="flex gap-2 -m-1 overflow-x-auto p-1 lg:flex-wrap" {...rest}>
      {options.map((option) => {
        const selected = value.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            disabled={option.disabled}
            data-force={option.force}
            className={chip(selected)}
            onClick={() => onValueChange(selected ? value.filter((v) => v !== option.value) : [...value, option.value])}
          >
            {option.label}
            {option.count != null && <span className={cn('text-secondary', selected ? 'text-surface' : 'text-muted')}>{option.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
