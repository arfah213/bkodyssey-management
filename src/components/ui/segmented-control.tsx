import { RadioGroup as R } from 'radix-ui'
import { cn } from '../../lib/cn'
import { useFieldControl } from './field'
import type { Option } from './select'

type Props<T extends string> = {
  options: Array<Option & { value: T }>
  value: T
  onValueChange: (value: T) => void
  disabled?: boolean
  invalid?: boolean
  'aria-label'?: string
  'data-force'?: string
}

export function SegmentedControl<T extends string>({ options, value, onValueChange, disabled, invalid, 'data-force': force, ...rest }: Props<T>) {
  const field = useFieldControl(invalid)
  return (
    <R.Root
      id={field.aria.id}
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      disabled={disabled}
      orientation="horizontal"
      aria-labelledby={field.labelId}
      className={cn('flex w-full flex-wrap gap-1 rounded-control hair bg-bg p-1', field.invalid ? 'border-danger' : 'border-line', disabled && 'opacity-45')}
      {...rest}
    >
      {options.map((option, i) => (
        <R.Item
          key={option.value}
          value={option.value}
          data-force={i === 1 ? force : undefined}
          className={cn(
            'h-11 shrink-0 grow whitespace-nowrap rounded-[7px] hair border-transparent px-3 lg:h-8 text-body text-muted transition-colors duration-150',
            'hov:text-fg prs:bg-pressed data-[state=checked]:border-line data-[state=checked]:bg-surface data-[state=checked]:font-medium data-[state=checked]:text-fg',
          )}
        >
          {option.label}
        </R.Item>
      ))}
    </R.Root>
  )
}
