import { cn } from '../../lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('block animate-skeleton rounded-control bg-[color-mix(in_srgb,var(--text-subtle)_22%,transparent)]', className)} />
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-14 items-center gap-3 hair-b border-line">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3 rounded-card hair border-line bg-surface p-4">
      <Skeleton className="h-4 w-2/5" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-3/5" />
    </div>
  )
}

export function SkeletonStats() {
  return (
    <div role="status" aria-label="Loading" className="grid grid-cols-2 gap-2">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-2 rounded-card hair border-line bg-surface p-4">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-6 w-3/4" />
        </div>
      ))}
    </div>
  )
}
