import { Check } from 'lucide-react'
import { Checkbox as C } from 'radix-ui'
import { useId, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

type RowProps = { htmlFor: string; label: ReactNode; error?: string; disabled?: boolean; children: ReactNode; spread?: boolean }

/** Label row shared by checkbox, radio and switch: the whole row is the tap target. */
export function ChoiceRow({ htmlFor, label, error, disabled, children, spread }: RowProps) {
  return (
    <div className={cn(disabled && 'opacity-45')}>
      <div className={cn('flex min-h-11 items-center gap-3', spread && 'flex-row-reverse')}>
        {children}
        <label htmlFor={htmlFor} className="flex-1 py-2 text-body">
          {label}
        </label>
      </div>
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="m-0 text-label text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

type Props = {
  label: ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  error?: string
  /** Keeps the label for screen readers only, e.g. in a table column. */
  hideLabel?: boolean
  'data-force'?: string
}

export function Checkbox({ label, checked, onCheckedChange, disabled, error, hideLabel, ...rest }: Props) {
  const id = useId()
  return (
    <ChoiceRow htmlFor={id} label={hideLabel ? <span className="sr-only">{label}</span> : label} error={error} disabled={disabled}>
      <C.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onCheckedChange(next === true)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] bg-surface p-0 transition-colors duration-150 prs:scale-90',
          'data-[state=checked]:border-fg data-[state=checked]:bg-fg data-[state=checked]:text-surface hov:border-fg',
          error ? 'border-danger' : 'border-control',
        )}
        {...rest}
      >
        <C.Indicator className="flex">
          <Check size={14} strokeWidth={2.5} />
        </C.Indicator>
      </C.Root>
    </ChoiceRow>
  )
}
