import { CircleCheck } from 'lucide-react'
import { cn } from '../../lib/cn'

export type PickableProject = { id: string; title: string; detail: string; /** False before the deal is accepted. */ billable: boolean }

export const NOT_YET = 'Available once the deal is accepted'

/** The client's projects. Ones that can't be invoiced yet are listed, with the reason. */
export function ProjectPicker({ projects, value, onSelect }: { projects: PickableProject[]; value: string | null; onSelect: (id: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Project" className="flex flex-col gap-2">
      {projects.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={value === p.id}
          disabled={!p.billable}
          onClick={() => onSelect(p.id)}
          className={cn(
            'flex min-h-14 w-full items-center gap-3 rounded-control hair bg-surface px-3 py-2 text-left text-fg hov:bg-hover prs:bg-pressed disabled:bg-transparent',
            value === p.id ? 'border-fg' : 'border-line',
          )}
        >
          <span className="min-w-0 flex-1">
            <span className={cn('block text-row', !p.billable && 'text-muted')}>{p.title}</span>
            <span className="block text-secondary text-muted">{p.billable ? p.detail : NOT_YET}</span>
          </span>
          {value === p.id && <CircleCheck size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />}
        </button>
      ))}
    </div>
  )
}
