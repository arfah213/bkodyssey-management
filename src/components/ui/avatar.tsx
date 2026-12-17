import { initials } from '../../lib/format'

export function Avatar({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) {
  return (
    <span
      role="img"
      aria-label={name}
      className={`display inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--avatar-bg)] text-[var(--avatar-fg)] ${size === 'lg' ? 'size-14 text-body' : 'size-10 text-secondary'}`}
    >
      {initials(name)}
    </span>
  )
}
