import { Popover as P } from 'radix-ui'
import { useState, type ReactElement, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { usePortalContainer } from './portal'
import { panel } from './select'
import { useBackClose } from '../../lib/overlays'

export const popoverClass = cn(panel, 'w-72 max-w-[calc(100vw-32px)] p-3 text-body')

export function Popover({ trigger, children, label }: { trigger: ReactElement; children: ReactNode; label: string }) {
  const container = usePortalContainer()
  const [open, setOpen] = useState(false)
  useBackClose(open, () => setOpen(false))
  return (
    <P.Root open={open} onOpenChange={setOpen}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal container={container}>
        <P.Content aria-label={label} sideOffset={4} collisionPadding={8} className={cn(popoverClass, 'z-50 animate-fade')}>
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
