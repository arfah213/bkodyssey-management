import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '../../lib/cn'
import type { Status } from './list-row'

const dot: Record<Status, string> = { danger: 'bg-danger', info: 'bg-info', success: 'bg-success', neutral: 'bg-neutral' }
const link = 'truncate rounded-control no-underline hov:underline prs:bg-pressed'

type Props = {
  layout: 'row' | 'card'
  tone: Status
  client: string
  clientTo: string
  project: string
  projectTo: string
  label: string
  relative: string
  late?: boolean
  /** Call, WhatsApp and Mark done. Always visible, so they work by touch. */
  contact?: ReactNode
  markDone?: ReactNode
  'data-force'?: string
}

/** One reminder: a table-like row on laptop, a card row with its own action line on phone. */
export function ReminderRow({ layout, tone, client, clientTo, project, projectTo, label, relative, late, contact, markDone, 'data-force': force }: Props) {
  const marker = <span className={cn('size-2 shrink-0 rounded-full', dot[tone])} aria-hidden="true" />
  const who = (
    <Link to={clientTo} className={cn(link, 'text-row text-fg')}>
      {client}
    </Link>
  )
  const job = (
    <Link to={projectTo} className={cn(link, 'text-secondary text-muted')}>
      {project}
    </Link>
  )
  const when = <span className={cn('shrink-0 text-secondary', late ? 'text-danger' : 'text-muted')}>{relative}</span>
  const open = (
    <Link
      to={projectTo}
      aria-label={`Open ${project}`}
      data-force={force}
      className="flex size-11 shrink-0 items-center justify-center rounded-control text-muted hov:bg-hover hov:text-fg prs:bg-pressed lg:size-9"
    >
      <ArrowUpRight size={20} strokeWidth={1.75} aria-hidden="true" />
    </Link>
  )

  if (layout === 'row') {
    return (
      <li aria-label={`${client}: ${label}`} className="flex min-h-16 items-center gap-3 py-1 [&:not(:last-child)]:hair-b">
        {marker}
        <div className="flex w-1/4 min-w-0 shrink-0 flex-col items-start">
          {who}
          {job}
        </div>
        <p className="m-0 min-w-0 flex-1 truncate text-body">{label}</p>
        <span className="w-24 shrink-0">{when}</span>
        <div className="flex shrink-0 items-center gap-1">
          {contact}
          <span className="flex w-28 justify-end">{markDone}</span>
          {open}
        </div>
      </li>
    )
  }
  return (
    <li aria-label={`${client}: ${label}`} className="flex flex-col py-1.5 [&:not(:last-child)]:hair-b">
      <div className="flex min-w-0 items-baseline gap-2">
        {marker}
        <span className="flex min-w-0 max-w-[60%] shrink-0">{who}</span>
        <span className="flex min-w-0 flex-1">{job}</span>
      </div>
      <div className="flex min-w-0 items-baseline gap-2 pl-4">
        <p className="m-0 min-w-0 flex-1 truncate text-body">{label}</p>
        {when}
      </div>
      <div className="flex items-center gap-1 pl-2">
        {contact}
        {open}
        <span className="ml-auto">{markDone}</span>
      </div>
    </li>
  )
}
