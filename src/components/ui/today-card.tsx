import { Fragment } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'
import { Skeleton } from './skeleton'

export type TodayCount = { label: string; count: number; to: string; force?: string }

/** The signature ink card (PLAN.md section 6.4). Only the first count is yellow. */
export function TodayCard({ counts, secondary, loading }: { counts: TodayCount[]; secondary?: Array<{ label: string; to: string }>; loading?: boolean }) {
  return (
    <section aria-label="Today" className="rounded-sheet hair border-[var(--ink-border)] bg-ink p-4 text-on-ink">
      <p className="m-0 pb-2 text-label text-on-ink-muted">Today</p>
      <div className="grid grid-cols-3 gap-2">
        {counts.map((item, i) => (
          <Link
            key={item.label}
            to={item.to}
            data-force={item.force}
            aria-busy={loading || undefined}
            className={cn(
              'flex min-h-14 flex-col rounded-control p-1 text-on-ink no-underline',
              'hov:bg-[color-mix(in_srgb,var(--on-ink)_8%,transparent)] prs:bg-[color-mix(in_srgb,var(--on-ink)_16%,transparent)]',
            )}
          >
            {loading ? <Skeleton className="my-1 h-8 w-12 lg:h-11" /> : <span className={cn('text-hero', i === 0 && 'text-brand')}>{item.count}</span>}
            <span className="text-label text-on-ink-muted">{item.label}</span>
          </Link>
        ))}
      </div>
      {secondary && (
        <p className="m-0 flex flex-wrap items-center gap-x-2 pt-3 text-secondary text-on-ink-muted">
          {loading ? (
            <Skeleton className="my-2 h-4 w-48" />
          ) : (
            secondary.map((item, i) => (
              <Fragment key={item.to}>
                {i > 0 && <span aria-hidden="true">·</span>}
                <Link
                  to={item.to}
                  className="flex min-h-11 items-center rounded-control text-on-ink-muted no-underline hov:text-on-ink hov:underline prs:bg-[color-mix(in_srgb,var(--on-ink)_16%,transparent)] lg:min-h-9"
                >
                  {item.label}
                </Link>
              </Fragment>
            ))
          )}
        </p>
      )}
    </section>
  )
}
