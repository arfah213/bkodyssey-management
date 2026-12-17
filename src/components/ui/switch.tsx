import { Switch as S } from 'radix-ui'
import { useId } from 'react'
import { cn } from '../../lib/cn'
import { ChoiceRow } from './checkbox'

type Props = {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  error?: string
  'data-force'?: string
}

export function Switch({ label, checked, onCheckedChange, disabled, error, ...rest }: Props) {
  const id = useId()
  return (
    <ChoiceRow htmlFor={id} label={label} error={error} disabled={disabled} spread>
      <S.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full border-[1.5px] p-0 transition-colors duration-150 hov:brightness-95 prs:brightness-90',
          'data-[state=checked]:border-fg data-[state=checked]:bg-fg data-[state=unchecked]:bg-control',
          error ? 'border-danger' : 'border-transparent',
        )}
        {...rest}
      >
        <S.Thumb className="block size-[22px] translate-x-[1.5px] rounded-full bg-surface transition-transform duration-150 ease-out data-[state=checked]:translate-x-[21.5px]" />
      </S.Root>
    </ChoiceRow>
  )
}
