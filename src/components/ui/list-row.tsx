import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'

export type Status = 'danger' | 'info' | 'success' | 'neutral'

const dot: Record<Status, string> = { danger: 'bg-danger', info: 'bg-info', success: 'bg-success', neutral: 'bg-neutral' }

type Props = {
  title: string
  secondary?: string
  /** Status is always a dot plus a text label, never colour alone. */
  status?: Status
  statusLabel?: string
  leading?: ReactNode
  trailing?: ReactNode
  /** Shown after the secondary line, such as a balance. */
  badge?: ReactNode
  to?: string
  onClick?: () => void
  disabled?: boolean
  'data-force'?: string
}

export function ListRow({ title, secondary, status, statusLabel, leading, trailing, badge, to, onClick, disabled, 'data-force': force }: Props) {
  const body = (
    <>
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-row">{title}</span>
        {(secondary || statusLabel) && (
          <span className="flex min-w-0 items-center gap-1.5 text-secondary text-muted">
            {status && <span className={cn('size-2 shrink-0 rounded-full', dot[status])} aria-hidden="true" />}
            <span className="truncate">{[statusLabel, secondary].filter(Boolean).join(' · ')}</span>
          </span>
        )}
        {badge && <span className="flex pt-0.5">{badge}</span>}
      </span>
    </>
  )
  const main = cn(
    'flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-control border-0 bg-transparent px-1 py-2 text-left text-fg no-underline',
    (to || onClick) && 'hov:bg-hover prs:bg-pressed',
    disabled && 'pointer-events-none opacity-45',
  )
  return (
    <div className="flex items-center gap-2 hair-b border-line">
      {to ? (
        <Link to={to} className={main} data-force={force} aria-disabled={disabled || undefined}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" className={main} onClick={onClick} disabled={disabled} data-force={force}>
          {body}
        </button>
      ) : (
        <div className={main}>{body}</div>
      )}
      {trailing}
    </div>
  )
}
