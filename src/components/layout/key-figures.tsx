import type { CSSProperties, ReactNode } from 'react'

export type KeyFigure = { label: string; value: ReactNode; note?: ReactNode }

/** Four figures across, two by two where there is less than 672px. */
export function KeyFigures({ items }: { items: KeyFigure[] }) {
  return (
    <div className="@container">
      <dl className="m-0 grid grid-cols-2 gap-2 @2xl:grid-cols-4 lg:gap-4">
      {items.map((item) => (
        <div key={item.label} className="flex min-w-0 flex-col gap-1 rounded-card hair border-line bg-surface p-3 lg:p-5">
          <dt className="text-label text-muted">{item.label}</dt>
          {typeof item.value === 'string' ? (
            // Long amounts shrink to stay on one line.
            <dd className="m-0 min-w-0 [container-type:inline-size]">
              <span className="block text-figure text-fit" style={{ '--chars': Math.max(item.value.length, 1) } as CSSProperties}>
                {item.value}
              </span>
            </dd>
          ) : (
            <dd className="m-0 min-w-0 break-words text-figure">{item.value}</dd>
          )}
          {item.note && <dd className="m-0 text-secondary text-muted">{item.note}</dd>}
        </div>
      ))}
      </dl>
    </div>
  )
}
