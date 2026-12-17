import { MoreHorizontal } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { DropdownMenu, IconButton, type MenuItem } from '../ui'

type HeaderProps = { id?: string; title: string; count?: number; actions?: ReactNode; menu?: MenuItem[] }

/** The header sits inside the card: title, count, actions, then the overflow menu. */
export function CardHeader({ id, title, count, actions, menu }: HeaderProps) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-2 lg:min-h-9">
      <h2 id={id} className="m-0 flex min-w-0 items-baseline gap-2 text-section">
        {title}
        {count != null && <span className="text-secondary text-muted">{count}</span>}
      </h2>
      {(actions || menu) && (
        <div className="flex shrink-0 items-center gap-1 [&>button]:!gap-1.5 [&>button]:!px-2 [&>button:last-child]:-mr-2 [&>div]:-mr-2">
          {actions}
          {menu && <DropdownMenu trigger={<IconButton icon={MoreHorizontal} label={`${title} options`} />} items={menu} />}
        </div>
      )}
    </div>
  )
}

/** A titled block of a page. */
export function Card({ children, className, ...header }: HeaderProps & { children?: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={cn('flex min-w-0 flex-col gap-3 rounded-card hair border-line bg-surface p-5 lg:p-6', className)}>
      <CardHeader id={id} {...header} />
      {children}
    </section>
  )
}
