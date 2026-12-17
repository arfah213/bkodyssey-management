import { Search, X } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type Ref, type TextareaHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'
import { formatAmountInput, formatPhoneInput } from '../../lib/format'
import { controlBox, useFieldControl } from './field'

export type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & {
  invalid?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  'data-force'?: string
  ref?: Ref<HTMLInputElement>
}

export function TextInput({ invalid, leading, trailing, className, id, disabled, type = 'text', 'data-force': force, ...props }: TextInputProps) {
  const field = useFieldControl(invalid, id)
  return (
    <div data-ring="wrap" data-force={force} className={cn(controlBox(field.invalid, disabled), 'h-12 lg:h-11', className)}>
      {leading}
      <input type={type} disabled={disabled} className="h-full w-full min-w-0 flex-1 border-0 bg-transparent p-0" {...field.aria} {...props} />
      {trailing}
    </div>
  )
}

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean; 'data-force'?: string }

/** Grows with its content up to about 12 lines, then scrolls. */
export function Textarea({ invalid, className, id, disabled, value, onInput, 'data-force': force, rows = 3, ...props }: TextareaProps) {
  const field = useFieldControl(invalid, id)
  const inner = useRef<HTMLTextAreaElement>(null)
  const grow = () => {
    const el = inner.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 288)}px`
  }
  useLayoutEffect(grow, [value])
  return (
    <div data-ring="wrap" data-force={force} className={cn(controlBox(field.invalid, disabled), 'py-3', className)}>
      <textarea
        ref={inner}
        rows={rows}
        disabled={disabled}
        value={value}
        onInput={(e) => {
          grow()
          onInput?.(e)
        }}
        className="w-full resize-none border-0 bg-transparent p-0"
        {...field.aria}
        {...props}
      />
    </div>
  )
}

type SearchInputProps = Omit<TextInputProps, 'value' | 'onChange' | 'leading' | 'trailing'> & {
  value: string
  onValueChange: (value: string) => void
}

export function SearchInput({ value, onValueChange, placeholder = 'Search', disabled, ...props }: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <TextInput
      ref={ref}
      type="search"
      aria-label={placeholder}
      placeholder={placeholder}
      disabled={disabled}
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      leading={<Search size={18} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />}
      trailing={
        value && !disabled ? (
          <button
            type="button"
            aria-label="Clear search"
            className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-control text-muted hov:text-fg prs:bg-pressed"
            onClick={() => {
              onValueChange('')
              ref.current?.focus()
            }}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null
      }
      {...props}
    />
  )
}

type AmountInputProps = Omit<TextInputProps, 'value' | 'onChange' | 'type' | 'leading'> & {
  value: number | null
  onValueChange: (value: number | null) => void
}

export function AmountInput({ value, onValueChange, ...props }: AmountInputProps) {
  const toText = (n: number | null) => (n == null ? '' : formatAmountInput(String(n)).text)
  const [text, setText] = useState(() => toText(value))
  // Keep what was typed ("12.") unless the value was changed from outside.
  const shown = formatAmountInput(text).value === value ? text : toText(value)
  return (
    <TextInput
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      leading={<span className="text-muted">Rs</span>}
      value={shown}
      onChange={(e) => {
        const next = formatAmountInput(e.target.value)
        setText(next.text)
        onValueChange(next.value)
      }}
      {...props}
    />
  )
}

type PhoneInputProps = Omit<TextInputProps, 'value' | 'onChange' | 'type'> & { value: string; onValueChange: (value: string) => void }

export function PhoneInput({ value, onValueChange, ...props }: PhoneInputProps) {
  return (
    <TextInput
      type="tel"
      inputMode="tel"
      autoComplete="off"
      placeholder="0319 1234567"
      value={formatPhoneInput(value)}
      onChange={(e) => onValueChange(formatPhoneInput(e.target.value))}
      {...props}
    />
  )
}
