import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

type Props = { title: string; backTo?: string; actions?: ReactNode; 'data-force'?: string }

export function PageHeader({ title, backTo, actions, 'data-force': force }: Props) {
  return (
    <header className="flex min-h-11 items-center gap-2">
      {backTo && (
        <Link
          to={backTo}
          aria-label="Back"
          data-force={force}
          className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-control text-muted hov:bg-hover hov:text-fg prs:bg-pressed"
        >
          <ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />
        </Link>
      )}
      <h1 className="m-0 min-w-0 flex-1 truncate text-title">{title}</h1>
      {actions}
    </header>
  )
}
