import { Tabs as T } from 'radix-ui'
import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type TabItem = { value: string; label: string; content: ReactNode; disabled?: boolean; force?: string }

export function Tabs({ items, value, onValueChange, label }: { items: TabItem[]; value: string; onValueChange: (value: string) => void; label: string }) {
  return (
    <T.Root value={value} onValueChange={onValueChange}>
      <T.List aria-label={label} className="flex gap-4 overflow-x-auto hair-b border-line">
        {items.map((item) => (
          <T.Trigger
            key={item.value}
            value={item.value}
            disabled={item.disabled}
            data-force={item.force}
            className={cn(
              'h-11 shrink-0 border-0 border-b-2 border-transparent bg-transparent px-1 text-body text-muted -outline-offset-2 hov:text-fg prs:bg-pressed disabled:opacity-45',
              'data-[state=active]:border-[var(--tab-underline)] data-[state=active]:font-medium data-[state=active]:text-[var(--tab-active)]',
            )}
          >
            {item.label}
          </T.Trigger>
        ))}
      </T.List>
      {items.map((item) => (
        <T.Content key={item.value} value={item.value} className="pt-3">
          {item.content}
        </T.Content>
      ))}
    </T.Root>
  )
}
