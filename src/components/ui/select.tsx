import { Check, ChevronDown } from 'lucide-react'
import { Select as S } from 'radix-ui'
import { useState } from 'react'
import { cn } from '../../lib/cn'
import { controlBox, useFieldControl } from './field'
import { usePortalContainer } from './portal'
import { Skeleton } from './skeleton'
import { useBackClose } from '../../lib/overlays'

export type Option = { value: string; label: string; detail?: string }

export const panel = 'rounded-card hair border-line bg-surface shadow-float'
export const optionRow =
  'flex min-h-11 w-full items-center justify-between gap-3 rounded-control px-3 text-left text-body text-fg select-none cursor-pointer lg:min-h-9 ' +
  'hov:bg-hover prs:bg-pressed data-[highlighted]:bg-hover data-[disabled]:opacity-45'

type SelectProps = {
  options: Option[]
  value?: string
  onValueChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  loading?: boolean
  'aria-label'?: string
  'data-force'?: string
}

export function Select({ options, value, onValueChange, placeholder = 'Choose', disabled, invalid, loading, ...rest }: SelectProps) {
  const field = useFieldControl(invalid)
  const container = usePortalContainer()
  const [open, setOpen] = useState(false)
  useBackClose(open, () => setOpen(false))
  return (
    <S.Root open={open} onOpenChange={setOpen} value={value ?? ''} onValueChange={onValueChange} disabled={disabled}>
      <S.Trigger className={cn(controlBox(field.invalid, disabled), 'h-12 justify-between text-left data-[placeholder]:text-subtle lg:h-11')} aria-busy={loading || undefined} {...field.aria} {...rest}>
        <span className="truncate">
          {loading ? <Skeleton className="h-4 w-32" /> : <S.Value placeholder={placeholder} />}
        </span>
        <S.Icon>
          <ChevronDown size={18} strokeWidth={1.75} className="text-muted" />
        </S.Icon>
      </S.Trigger>
      <S.Portal container={container}>
        <S.Content
          position="popper"
          sideOffset={4}
          className={cn(panel, 'z-50 max-h-[min(320px,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] animate-fade overflow-hidden')}
        >
          <S.Viewport className="overscroll-contain p-1">
            {loading ? (
              <div className="flex flex-col gap-3 p-3" aria-label="Loading options">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ) : (
              options.map((option) => (
                <S.Item key={option.value} value={option.value} className={optionRow}>
                  <S.ItemText>{option.label}</S.ItemText>
                  <S.ItemIndicator>
                    <Check size={18} strokeWidth={1.75} />
                  </S.ItemIndicator>
                </S.Item>
              ))
            )}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  )
}
