import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { PageHeader } from '../ui'

export type Crumb = { label: string; to: string }

type Props = {
  title: string
  /** Shown beside the title. */
  subtitle?: ReactNode
  /** Laptop only. On phone and tablet the back arrow replaces it. */
  breadcrumb?: Crumb[]
  backTo?: string
  actions?: ReactNode
  children?: ReactNode
}

/** The page frame: header, then content 24px apart. Width and padding come from AppShell. */
export function Page({ title, subtitle, breadcrumb, backTo, actions, children }: Props) {
  const laptop = useIsLaptop()
  return (
    <>
      {laptop ? (
        <header className="flex flex-col gap-1">
          {breadcrumb && <Breadcrumb items={breadcrumb} />}
          <div className="flex min-h-11 items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
              <h1 className="m-0 truncate text-title">{title}</h1>
              {subtitle && <p className="m-0 text-body text-muted">{subtitle}</p>}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          </div>
        </header>
      ) : (
        <div>
          <PageHeader title={title} backTo={backTo ?? breadcrumb?.at(-1)?.to} actions={actions} />
          {subtitle && <p className="m-0 text-secondary text-muted">{subtitle}</p>}
        </div>
      )}
      {children}
    </>
  )
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-secondary text-muted">
      {items.map((item, i) => (
        <Fragment key={item.to}>
          {i > 0 && <span aria-hidden="true">/</span>}
          <Link to={item.to} className="truncate rounded-control text-muted no-underline hov:text-fg hov:underline prs:bg-pressed">
            {item.label}
          </Link>
        </Fragment>
      ))}
    </nav>
  )
}
