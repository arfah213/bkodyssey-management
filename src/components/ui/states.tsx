import { CircleAlert, RotateCw, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'

export function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title?: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <Icon size={20} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
      {title && <h2 className="m-0 text-section">{title}</h2>}
      <p className="m-0 max-w-xs text-body text-muted">{text}</p>
      {action}
    </div>
  )
}

export function InlineError({ message, onRetry, retrying }: { message: string; onRetry?: () => void; retrying?: boolean }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-card bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))] py-1 pl-3 pr-1">
      <CircleAlert size={20} strokeWidth={1.75} className="shrink-0 text-danger" aria-hidden="true" />
      <p className="m-0 min-w-0 flex-1 py-2 text-body text-danger">{message}</p>
      {onRetry && (
        <Button size="sm" variant="ghost" icon={RotateCw} loading={retrying} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function FullPageError({ title, message, onRetry, retryLabel = 'Try again' }: { title: string; message: string; onRetry?: () => void; retryLabel?: string }) {
  return (
    <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center">
      <CircleAlert size={20} strokeWidth={1.75} className="text-danger" aria-hidden="true" />
      <h1 className="m-0 text-title">{title}</h1>
      <p className="m-0 max-w-sm text-body text-muted">{message}</p>
      {onRetry && (
        <Button variant="secondary" icon={RotateCw} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
