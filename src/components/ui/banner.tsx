import { WifiOff, type LucideIcon } from 'lucide-react'

/** A slim, full-width notice. */
export function Banner({ text, icon: Icon = WifiOff }: { text: string; icon?: LucideIcon }) {
  return (
    <div role="status" className="flex items-center gap-2 hair-b border-line bg-[color-mix(in_srgb,var(--info)_10%,var(--surface))] px-4 py-2 text-secondary text-info">
      <Icon size={18} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  )
}
