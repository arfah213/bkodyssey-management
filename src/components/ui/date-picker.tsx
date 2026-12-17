import { addDays } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { Dialog as D, Popover as P } from 'radix-ui'
import { useState, type ReactElement, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { formatDate, toISODate } from '../../lib/format'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { SheetContent } from './bottom-sheet'
import { Button } from './button'
import { Calendar } from './calendar'
import { controlBox, useFieldControl } from './field'
import { usePortalContainer } from './portal'
import { panel } from './select'
import { useBackClose } from '../../lib/overlays'

type PickerProps = { open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactElement; title: string; children: ReactNode }

/** Popover on laptop, bottom sheet on phone. Shared with the range picker. */
export function ResponsivePicker({ open, onOpenChange, trigger, title, children }: PickerProps) {
  const laptop = useIsLaptop()
  const container = usePortalContainer()
  useBackClose(open, () => onOpenChange(false))
  if (laptop) {
    return (
      <P.Root modal open={open} onOpenChange={onOpenChange}>
        <P.Trigger asChild>{trigger}</P.Trigger>
        <P.Portal container={container}>
          <P.Content align="start" sideOffset={4} collisionPadding={8} aria-label={title} className={cn(panel, 'z-50 w-[340px] animate-fade p-2')}>
            {children}
          </P.Content>
        </P.Portal>
      </P.Root>
    )
  }
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Trigger asChild>{trigger}</D.Trigger>
      <SheetContent title={title} onSwipeDown={() => onOpenChange(false)}>
        {children}
      </SheetContent>
    </D.Root>
  )
}

export function DatePickerPanel({ value, onSelect, autoFocus }: { value: string | null; onSelect: (value: string | null) => void; autoFocus?: boolean }) {
  return (
    <div>
      <div className="mb-1 flex gap-2">
        <Button size="sm" block onClick={() => onSelect(toISODate(new Date()))}>
          Today
        </Button>
        <Button size="sm" block onClick={() => onSelect(toISODate(addDays(new Date(), 1)))}>
          Tomorrow
        </Button>
        <Button size="sm" block variant="ghost" onClick={() => onSelect(null)}>
          Clear
        </Button>
      </div>
      <Calendar selected={value} onSelect={onSelect} autoFocus={autoFocus} />
    </div>
  )
}

type Props = {
  value: string | null
  onValueChange: (value: string | null) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  'aria-label'?: string
  'data-force'?: string
}

export function DatePicker({ value, onValueChange, placeholder = 'Pick a date', disabled, invalid, ...rest }: Props) {
  const [open, setOpen] = useState(false)
  const field = useFieldControl(invalid)
  return (
    <ResponsivePicker
      open={open}
      onOpenChange={setOpen}
      title={rest['aria-label'] ?? field.label ?? placeholder}
      trigger={
        <button
          type="button"
          disabled={disabled}
          className={cn(controlBox(field.invalid, disabled), 'h-12 justify-between text-left lg:h-11', !value && 'text-subtle')}
          {...field.aria}
          {...rest}
        >
          <span className="truncate">{value ? formatDate(value) : placeholder}</span>
          <CalendarDays size={18} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
        </button>
      }
    >
      <DatePickerPanel
        value={value}
        autoFocus
        onSelect={(next) => {
          onValueChange(next)
          setOpen(false)
        }}
      />
    </ResponsivePicker>
  )
}
