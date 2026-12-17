import { createContext, useContext, useId, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

type FieldState = { id: string; describedBy?: string; labelId: string; label: string; invalid: boolean }
const FieldContext = createContext<FieldState | null>(null)

/** What a control spreads on its focusable element so label, helper and error are announced. */
export function useFieldControl(ownInvalid?: boolean, ownId?: string) {
  const field = useContext(FieldContext)
  const fallback = useId()
  const invalid = Boolean(ownInvalid || field?.invalid)
  return {
    invalid,
    labelId: field?.labelId,
    label: field?.label,
    aria: {
      id: ownId ?? field?.id ?? fallback,
      'aria-describedby': field?.describedBy,
      'aria-invalid': invalid || undefined,
    },
  }
}

type FieldProps = { label: string; helper?: string; error?: string; children: ReactNode; className?: string }

/** Visible label, control, and a reserved line for helper or error so the layout never jumps. */
export function Field({ label, helper, error, children, className }: FieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const labelId = `${id}-label`
  return (
    <FieldContext.Provider value={{ id, labelId, label, describedBy: error || helper ? messageId : undefined, invalid: Boolean(error) }}>
      <div className={cn('relative flex min-w-0 flex-col gap-1.5', className)}>
        <label id={labelId} htmlFor={id} className="text-formlabel text-muted">
          {label}
        </label>
        {children}
        {(error || helper) && (
          <p
            id={messageId}
            role={error ? 'alert' : undefined}
            className={cn('m-0 text-formlabel', error ? 'text-danger' : 'text-muted', !helper && 'absolute inset-x-0 top-full mt-0.5 !leading-4')}
          >
            {error ?? helper}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  )
}

/** The shared box for every input-like control. */
export const controlBox = (invalid?: boolean, disabled?: boolean) =>
  cn(
    'flex w-full min-w-0 items-center gap-2 rounded-control hair bg-surface px-3 text-input transition-colors duration-150',
    invalid ? 'border-danger' : 'border-line',
    disabled ? 'opacity-45 pointer-events-none' : 'hov:border-subtle prs:bg-[color-mix(in_srgb,var(--text)_4%,var(--surface))]',
  )
