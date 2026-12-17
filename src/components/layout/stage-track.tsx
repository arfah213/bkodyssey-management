import { Check, CircleSlash } from 'lucide-react'
import { cn } from '../../lib/cn'
import type { ProjectStage } from '../../lib/project-rules'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { stages as labels } from '../ui'

const pipeline: ProjectStage[] = ['inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production', 'delivered', 'revisions', 'completed']

/** Where the job is in the pipeline. Refused and cancelled have left it. */
export function StageTrack({ stage, compact }: { stage: ProjectStage; compact?: boolean }) {
  const laptop = useIsLaptop()
  const index = pipeline.indexOf(stage)
  if (index < 0) {
    return (
      <p className="m-0 flex items-center gap-2 text-body text-muted">
        <CircleSlash size={18} strokeWidth={1.75} className="text-neutral" aria-hidden="true" />
        {labels[stage].label}. This job has ended.
      </p>
    )
  }
  if (compact ?? !laptop) {
    return (
      <div>
        <p className="m-0 pb-1 text-secondary text-muted">
          Step {index + 1} of {pipeline.length} · <span className="text-fg">{labels[stage].label}</span>
        </p>
        <div className="flex gap-1" aria-hidden="true">
          {pipeline.map((s, i) => (
            <span key={s} className={cn('h-1 flex-1 rounded-full', i <= index ? 'bg-fg' : 'bg-line')} />
          ))}
        </div>
      </div>
    )
  }
  return (
    <ol aria-label="Pipeline" className="m-0 grid list-none grid-cols-8 p-0">
      {pipeline.map((s, i) => (
        <li key={s} aria-current={i === index ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5 text-center">
          {i > 0 && <span aria-hidden="true" className={cn('absolute right-1/2 top-[9px] h-0.5 w-full', i <= index ? 'bg-fg' : 'bg-line')} />}
          <span
            aria-hidden="true"
            className={cn(
              'relative flex size-5 items-center justify-center rounded-full border-2',
              i < index ? 'border-fg bg-fg text-surface' : i === index ? 'border-fg bg-surface' : 'border-control bg-bg',
            )}
          >
            {i < index && <Check size={12} strokeWidth={3} />}
            {i === index && <span className="size-2 rounded-full bg-fg" />}
          </span>
          <span className={cn('text-secondary', i === index ? 'font-medium text-fg' : 'text-muted')}>{labels[s].label}</span>
          {i < index && <span className="sr-only">done</span>}
        </li>
      ))}
    </ol>
  )
}
