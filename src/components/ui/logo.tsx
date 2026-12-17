/** The BK mark on its ink square. Same geometry as public/favicon.svg. */
export function Logo({ className = 'size-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 750 750" role="img" aria-label="Bkodyssey" className={`${className} shrink-0 rounded-control`}>
      <rect width="750" height="750" fill="var(--on-brand)" />
      <path
        fill="var(--brand)"
        fillRule="evenodd"
        d="M141 163H472L355 345H198V409H357L472 587H141ZM196 226H356L320 276H196ZM196 475H320L355 524H196ZM541 163H609L455 376L608 587H541L384 376Z"
      />
    </svg>
  )
}
