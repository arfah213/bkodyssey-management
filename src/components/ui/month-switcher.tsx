import { ChevronLeft, ChevronRight } from 'lucide-react'
import { IconButton } from './button'

type Props = {
  label: string
  onPrevious: () => void
  onNext: () => void
  /** Why the next arrow is off; leave empty when it works. */
  nextBlocked?: string
}

/** ‹ December 2026 › */
export function MonthSwitcher({ label, onPrevious, onNext, nextBlocked }: Props) {
  return (
    <div role="group" aria-label="Month" className="flex items-center gap-1">
      <IconButton icon={ChevronLeft} label="Previous month" onClick={onPrevious} />
      <span className="min-w-36 text-center text-row" aria-live="polite">
        {label}
      </span>
      {/* The wrapper carries the tooltip, since a disabled button gets no pointer events. */}
      <span title={nextBlocked}>
        <IconButton icon={ChevronRight} label={nextBlocked ? `Next month: ${nextBlocked}` : 'Next month'} disabled={Boolean(nextBlocked)} onClick={onNext} />
      </span>
    </div>
  )
}
