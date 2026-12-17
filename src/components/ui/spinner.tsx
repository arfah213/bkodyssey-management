/** Only used inside buttons (PLAN.md section 6.9). */
export function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] animate-spin" aria-hidden="true" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}
