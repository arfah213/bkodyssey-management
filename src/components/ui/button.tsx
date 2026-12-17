import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../../lib/cn'
import { Spinner } from './spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive'

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-brand text-on-brand border-transparent hov:brightness-95 prs:brightness-90',
  secondary:
    'bg-surface text-fg border-line hov:bg-[color-mix(in_srgb,var(--text)_5%,var(--surface))] prs:bg-[color-mix(in_srgb,var(--text)_10%,var(--surface))]',
  ghost: 'bg-transparent text-fg border-transparent hov:bg-hover prs:bg-pressed',
  destructive: 'bg-danger text-surface border-transparent hov:brightness-95 prs:brightness-90',
}

const base =
  'inline-flex items-center justify-center gap-2 rounded-control hair text-row select-none whitespace-nowrap ' +
  'transition-[background-color,filter,transform] duration-150 ease-out prs:scale-[0.98] ' +
  'disabled:opacity-45 disabled:pointer-events-none'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  /** `sm` is for rows and toolbars; it keeps a 44px tap target on phones. */
  size?: 'md' | 'sm'
  loading?: boolean
  icon?: LucideIcon
  block?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function Button({ variant = 'secondary', size = 'md', loading, icon: Icon, block, className, children, disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(base, variants[variant], size === 'md' ? 'h-12 px-4 lg:h-11' : 'h-11 px-3 lg:h-9', block && 'w-full', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
      {children}
    </button>
  )
}

export type IconButtonProps = Omit<ButtonProps, 'icon' | 'block' | 'children' | 'size'> & { icon: LucideIcon; label: string }

export function IconButton({ icon: Icon, label, variant = 'ghost', loading, className, disabled, type = 'button', ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(base, variants[variant], 'size-11 shrink-0 lg:size-9', variant === 'ghost' && '!text-muted', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : <Icon size={20} strokeWidth={1.75} aria-hidden="true" />}
    </button>
  )
}
