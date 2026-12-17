import { Plus } from 'lucide-react'
import type { ButtonHTMLAttributes, Ref } from 'react'
import { cn } from '../../lib/cn'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; ref?: Ref<HTMLButtonElement>; 'data-force'?: string }

/** The floating + on phones. Position it with `className`. */
export function FloatingButton({ label, className, ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cn(
        'flex size-14 items-center justify-center rounded-full border-0 bg-brand text-on-brand shadow-float transition-[filter,transform] duration-150',
        'hov:brightness-95 prs:scale-95 prs:brightness-90 disabled:pointer-events-none disabled:opacity-45',
        className,
      )}
      {...props}
    >
      <Plus size={24} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}
