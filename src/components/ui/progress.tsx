/** "3 of 5" with a bar. */
export function Progress({ value, max, label, hideText }: { value: number; max: number; label?: string; hideText?: boolean }) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const text = `${value} of ${max}${label ? ` ${label}` : ''}`
  return (
    <div>
      {!hideText && <p className="m-0 pb-1 text-secondary text-muted">{text}</p>}
      <div role="progressbar" aria-label={text} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className={`h-full rounded-full ${ratio === 1 ? 'bg-success' : 'bg-fg'}`} style={{ width: `${ratio * 100}%` }} />
      </div>
    </div>
  )
}
