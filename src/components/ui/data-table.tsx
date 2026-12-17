import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { cn } from '../../lib/cn'

export type Column<T> = { key: string; header: string; cell: (row: T) => ReactNode; align?: 'right'; wide?: boolean }

type Props<T> = {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  /** Rows are clickable, and the first cell is a real link for keyboard users. */
  rowHref?: (row: T) => string
  /** For rows that open something on the same page. */
  onRowClick?: (row: T) => void
  /** Buttons at the row end, shown on hover or focus. */
  actions?: (row: T) => ReactNode
  label: string
  forceRow?: Record<string, string>
}

/** Laptop lists. */
export function DataTable<T>({ columns, rows, rowKey, rowHref, onRowClick, actions, label, forceRow }: Props<T>) {
  const navigate = useNavigate()
  return (
    <div className="overflow-x-clip rounded-card hair border-line bg-surface">
      <table aria-label={label} className="w-full border-collapse text-left text-body">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={cn('sticky top-0 z-10 hair-b border-line bg-surface px-3 py-3 text-label font-normal text-muted', column.align === 'right' && 'text-right')}>
                {column.header}
              </th>
            ))}
            {actions && (
              <th scope="col" className="sticky top-0 z-10 hair-b border-line bg-surface">
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              data-force={forceRow?.[rowKey(row)]}
              onClick={(e) => {
                // Menus are portaled elsewhere; their clicks bubble here through React only.
                const target = e.target as HTMLElement
                if (target.closest('a, button') || !e.currentTarget.contains(target)) return
                if (rowHref) navigate(rowHref(row))
                else onRowClick?.(row)
              }}
              className="group cursor-pointer hov:bg-hover prs:bg-pressed [&:not(:last-child)>td]:hair-b"
            >
              {columns.map((column, i) => (
                <td key={column.key} className={cn('h-14 border-line px-3 py-2', column.wide ? 'max-w-48 truncate' : 'whitespace-nowrap', column.align === 'right' && 'text-right')}>
                  {i === 0 && rowHref ? (
                    <Link to={rowHref(row)} className="rounded-control font-medium text-fg no-underline">
                      {column.cell(row)}
                    </Link>
                  ) : (
                    column.cell(row)
                  )}
                </td>
              ))}
              {actions && (
                <td className="h-14 w-px whitespace-nowrap border-line px-2">
                  <div className="flex justify-end opacity-0 focus-within:opacity-100 group-hover:opacity-100 group-data-[force]:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100">{actions(row)}</div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
