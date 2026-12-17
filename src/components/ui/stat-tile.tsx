import type { CSSProperties } from 'react'
import { Card } from './card'
import { Skeleton } from './skeleton'

type Props = {
  label: string
  value: string | number
  hint?: string
  /** A small marker beside the label, such as "now". */
  tag?: string
  to?: string
  loading?: boolean
  'data-force'?: string
}

export function StatTile({ label, value, hint, tag, to, loading, ...props }: Props) {
  return (
    <Card to={to} aria-busy={loading || undefined} {...props}>
      <p className="m-0 flex flex-wrap items-center justify-between gap-x-2 text-label text-muted">
        <span>{label}</span>
        {tag && <span className="rounded-full hair border-line px-2 text-label">{tag}</span>}
      </p>
      {loading ? <Skeleton className="my-1 h-6 w-24" /> : <div className="min-w-0 [container-type:inline-size]">
          <p className="m-0 text-figure text-fit" style={{ '--chars': Math.max(String(value).length, 1) } as CSSProperties}>
            {value}
          </p>
        </div>}
      {hint && <p className="m-0 text-secondary text-muted">{hint}</p>}
    </Card>
  )
}
