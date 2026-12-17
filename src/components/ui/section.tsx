import { useId, type ReactNode } from 'react'

/** A titled block of a detail page with its own action, usually Edit or Add. */
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex min-h-11 items-center justify-between gap-2 hair-b border-line lg:min-h-9">
        <h2 id={id} className="display m-0 text-body">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Read-only chips, for ad types and platforms. */
export function TagList({ tags, label }: { tags: string[]; label: string }) {
  if (!tags.length) return null
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-2 p-0">
      {tags.map((tag) => (
        <li key={tag} className="inline-flex h-7 items-center rounded-full hair border-line bg-surface px-3 text-secondary">
          {tag}
        </li>
      ))}
    </ul>
  )
}

export type Detail = { label: string; value: ReactNode }

/** Label and value pairs. Empty values show a dash, so a section never looks broken. */
export function DetailList({ items }: { items: Detail[] }) {
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-label text-muted">{label}</dt>
          <dd className="m-0 break-words text-body">{value === null || value === undefined || value === '' ? <span className="text-muted">–</span> : value}</dd>
        </div>
      ))}
    </dl>
  )
}
