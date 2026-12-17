import type { HTMLAttributes } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

export const cardClass = 'rounded-card hair border-line bg-surface p-4'
export const interactiveClass = 'no-underline text-fg hov:border-subtle prs:bg-[color-mix(in_srgb,var(--text)_5%,var(--surface))]'

export function Card({ to, className, children, ...props }: HTMLAttributes<HTMLElement> & { to?: string; 'data-force'?: string }) {
  if (to) {
    return (
      <Link to={to} className={cn(cardClass, interactiveClass, 'block', className)} {...props}>
        {children}
      </Link>
    )
  }
  return (
    <div className={cn(cardClass, className)} {...props}>
      {children}
    </div>
  )
}
