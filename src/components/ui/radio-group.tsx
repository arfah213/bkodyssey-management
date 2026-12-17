import { RadioGroup as R } from 'radix-ui'
import { useId } from 'react'
import { cn } from '../../lib/cn'
import { ChoiceRow } from './checkbox'
import type { Option } from './select'

type Props = {
  options: Option[]
  value: string
  onValueChange: (value: string) => void
  disabled?: boolean
  error?: string
  'aria-label': string
  'data-force'?: string
}

export function RadioGroup({ options, value, onValueChange, disabled, error, 'data-force': force, ...rest }: Props) {
  const id = useId()
  return (
    <R.Root value={value} onValueChange={onValueChange} disabled={disabled} aria-invalid={error ? true : undefined} {...rest}>
      {options.map((option, i) => (
        <ChoiceRow key={option.value} htmlFor={`${id}-${option.value}`} label={option.label} disabled={disabled}>
          <R.Item
            id={`${id}-${option.value}`}
            value={option.value}
            data-force={i === 0 ? force : undefined}
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] bg-surface p-0 prs:scale-90',
              'hov:border-fg data-[state=checked]:border-fg',
              error ? 'border-danger' : 'border-control',
            )}
          >
            <R.Indicator className="size-2.5 rounded-full bg-fg" />
          </R.Item>
        </ChoiceRow>
      ))}
      {error && (
        <p role="alert" className="m-0 text-label text-danger">
          {error}
        </p>
      )}
    </R.Root>
  )
}
