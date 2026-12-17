import { Tooltip as T } from 'radix-ui'
import type { ReactElement } from 'react'
import { usePortalContainer } from './portal'

export const tooltipClass = 'rounded-control hair border-[var(--ink-border)] bg-ink px-2.5 py-1.5 text-secondary text-on-ink'

export function Tooltip({ content, children }: { content: string; children: ReactElement }) {
  const container = usePortalContainer()
  return (
    <T.Provider delayDuration={300}>
      <T.Root>
        <T.Trigger asChild>{children}</T.Trigger>
        <T.Portal container={container}>
          <T.Content sideOffset={6} className={`${tooltipClass} z-50 animate-fade`}>
            {content}
          </T.Content>
        </T.Portal>
      </T.Root>
    </T.Provider>
  )
}
