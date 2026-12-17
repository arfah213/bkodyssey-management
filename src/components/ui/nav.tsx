import { Bell, ChartColumn, FileText, House, Settings, Users, type LucideIcon } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { cn } from '../../lib/cn'
import { Logo } from './logo'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  disabled?: boolean
  /** /dev/ui only: show a hover, pressed or focus state. */
  force?: string
}

export const navItems: NavItem[] = [
  { to: '/', label: 'Home', icon: House },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/reminders', label: 'Reminders', icon: Bell },
  { to: '/reports', label: 'Reports', icon: ChartColumn },
  { to: '/settings', label: 'Settings', icon: Settings },
]

/** The sidebar has room for Invoices; the tab bar keeps it under Reports. */
export const sidebarItems: NavItem[] = [...navItems.slice(0, 3), { to: '/invoices', label: 'Invoices', icon: FileText }, ...navItems.slice(3)]

// A detail page keeps its section lit: projects belong to Clients.
const isActive = (to: string, path: string, items: NavItem[]) => {
  if (to === '/') return path === '/'
  if (to === '/reports' && path.startsWith('/invoices')) return !items.some((i) => i.to === '/invoices')
  return path.startsWith(to) || (to === '/clients' && path.startsWith('/projects'))
}

type NavProps = { items?: NavItem[]; activePath?: string; className?: string }

export function TabBar({ items = navItems, activePath, className }: NavProps) {
  const location = useLocation()
  const path = activePath ?? location.pathname
  return (
    <nav
      aria-label="Main"
      className={cn('flex hair-t border-line bg-nav pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]', className)}
    >
      {items.map(({ to, label, icon: Icon, disabled, force }) => {
        const active = isActive(to, path, items)
        return (
          <Link
            key={to}
            to={to}
            aria-current={active ? 'page' : undefined}
            aria-disabled={disabled || undefined}
            data-force={force}
            className={cn(
              'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-control text-tab no-underline prs:bg-pressed',
              active ? 'text-[var(--tab-active)]' : 'text-subtle hov:text-fg',
              disabled && 'pointer-events-none opacity-45',
            )}
          >
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className={cn('max-w-full overflow-hidden text-ellipsis whitespace-nowrap border-b-2 pb-0.5', active ? 'border-[var(--tab-underline)]' : 'border-transparent')}>{label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

export function Sidebar({ items = sidebarItems, activePath, className }: NavProps) {
  const location = useLocation()
  const path = activePath ?? location.pathname
  return (
    <div className={cn('flex w-50 shrink-0 flex-col gap-6 hair-r border-line bg-nav p-3', className)}>
      <div className="flex items-center gap-3 px-2 pt-2">
        <Logo className="size-9" />
        <span className="display text-body">Bkodyssey</span>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {items.map(({ to, label, icon: Icon, disabled, force }) => {
          const active = isActive(to, path, items)
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              aria-disabled={disabled || undefined}
              data-force={force}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-control px-2 text-body no-underline prs:bg-pressed',
                active ? 'font-medium text-[var(--tab-active)]' : 'text-muted hov:bg-hover hov:text-fg',
                disabled && 'pointer-events-none opacity-45',
              )}
            >
              <span className={cn('h-5 w-0.5 rounded-full', active ? 'bg-[var(--tab-underline)]' : 'bg-transparent')} aria-hidden="true" />
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              {label}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
