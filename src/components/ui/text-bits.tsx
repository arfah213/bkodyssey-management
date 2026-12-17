import { Check } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from '../../lib/cn'
import { formatRs } from '../../lib/format'

/** A client's outstanding balance, in the pending colour. */
export function BalanceBadge({ amount }: { amount: number }) {
  return (
    <span className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full bg-[color-mix(in_srgb,var(--info)_10%,var(--surface))] px-2.5 text-secondary font-medium text-info">
      {formatRs(amount)}
    </span>
  )
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

/** The quiet indicator beside autosaving fields. */
export function SaveStatus({ state }: { state: SaveState }) {
  return (
    <span role="status" className={cn('flex min-h-4 items-center gap-1 text-label', state === 'error' ? 'text-danger' : 'text-muted')}>
      {state === 'saving' && 'Saving…'}
      {state === 'saved' && (
        <>
          <Check size={14} strokeWidth={1.75} aria-hidden="true" />
          Saved
        </>
      )}
      {state === 'error' && 'Not saved'}
    </span>
  )
}

/** The first three lines, with "Show more" only when something is cut off. */
export function ClampText({ text, lines = 3 }: { text: string; lines?: 2 | 3 }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [open, setOpen] = useState(false)
  const [clipped, setClipped] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (el && !open) setClipped(el.scrollHeight > el.clientHeight + 1)
  }, [text, open])
  return (
    <div>
      <p ref={ref} className={cn('m-0 whitespace-pre-wrap break-words text-body', !open && (lines === 2 ? 'line-clamp-2' : 'line-clamp-3'))}>
        {text}
      </p>
      {(clipped || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="min-h-11 rounded-control border-0 bg-transparent p-0 text-secondary font-medium text-info hov:underline lg:min-h-8"
        >
          {open ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  )
}
