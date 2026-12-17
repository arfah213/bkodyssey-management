import type { LucideIcon } from 'lucide-react'
import type { AnchorHTMLAttributes } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

const base =
  'inline-flex items-center justify-center gap-2 rounded-control hair text-row no-underline select-none whitespace-nowrap ' +
  'transition-[background-color,transform] duration-150 ease-out prs:scale-[0.98] aria-disabled:pointer-events-none aria-disabled:opacity-45'

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { icon?: LucideIcon; /** A page of the app. */ to?: string; 'data-force'?: string }

// wa.me opens in a new tab; tel: and mailto: hand off to the phone in place.
const external = (href?: string) => (href?.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})

/** A secondary button that is really a link: Call, WhatsApp, Email. */
export function LinkButton({ icon: Icon, className, children, href, to, ...props }: Props) {
  const all = {
    ...props,
    className: cn(base, 'h-11 border-line bg-surface px-3 text-fg hov:bg-[color-mix(in_srgb,var(--text)_5%,var(--surface))] prs:bg-[color-mix(in_srgb,var(--text)_10%,var(--surface))] lg:h-9', className),
    children: (
      <>
        {Icon && <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
        {children}
      </>
    ),
  }
  return to ? <Link to={to} {...all} /> : <a href={href} {...external(href)} {...all} />
}

/** The icon-only form, for the end of a row. */
export function IconLink({ icon: Icon, label, className, href, ...props }: Omit<Props, 'to' | 'icon'> & { icon: LucideIcon; label: string }) {
  return (
    <a
      href={href}
      {...external(href)}
      aria-label={label}
      className={cn(base, 'size-11 shrink-0 border-transparent text-muted hov:bg-hover prs:bg-pressed lg:size-9', className)}
      {...props}
    >
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </a>
  )
}
