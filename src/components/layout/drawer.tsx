import { X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useState, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { IconButton, PortalContext, usePortalContainer } from '../ui'
import { useReturnFocus } from '../ui/return-focus'
import { useBackClose } from '../../lib/overlays'

export type DrawerSize = 'md' | 'lg'
const widths: Record<DrawerSize, string> = { md: 'w-[560px]', lg: 'w-[720px]' }

type SurfaceProps = HTMLAttributes<HTMLDivElement> & { heading: ReactNode; close?: ReactNode; footer?: ReactNode }

/** The look of a drawer, separate from its behaviour so /dev/ui can show it inline. */
export function DrawerSurface({ heading, close, footer, children, className, ...props }: SurfaceProps) {
  return (
    <div className={cn('flex h-full w-full flex-col hair border-line bg-surface shadow-float', className)} {...props}>
      <div className="flex shrink-0 items-center justify-between gap-2 hair-b border-line px-6 pb-3 pt-[calc(12px+env(safe-area-inset-top))]">
        <div className="min-w-0 truncate text-section">{heading}</div>
        {close}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
      {footer && <div className="flex shrink-0 justify-end gap-2 hair-t border-line px-6 pb-[calc(16px+env(safe-area-inset-bottom))] pt-4 *:min-w-28">{footer}</div>}
    </div>
  )
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; size?: DrawerSize; footer?: ReactNode; children?: ReactNode }

/** Slides in from the right. Escape and a click outside ask to close; the page stays in view. */
export function Drawer({ open, onOpenChange, title, size = 'md', footer, children }: Props) {
  const container = usePortalContainer()
  const focus = useReturnFocus()
  useBackClose(open, () => onOpenChange(false))
  const [content, setContent] = useState<HTMLDivElement | null>(null)
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal container={container}>
        <D.Overlay className="fixed inset-0 z-40 animate-fade bg-scrim" />
        <D.Content
          {...focus}
          ref={setContent}
          aria-describedby={undefined}
          // A toast's Undo must not close the form underneath.
          onInteractOutside={(e) => (e.target as Element).closest('.toast-viewport') && e.preventDefault()}
          className={cn('fixed bottom-[var(--keyboard,0px)] right-0 top-0 z-50 max-w-[calc(100vw-48px)] animate-drawer', widths[size])}
        >
          {/* Menus and calendars open inside the drawer, so its scroll lock lets them scroll. */}
          <PortalContext.Provider value={content ?? undefined}>
            <DrawerSurface
              heading={<D.Title className="m-0 truncate text-section">{title}</D.Title>}
              close={
                <D.Close asChild>
                  <IconButton icon={X} label="Close" className="-mr-2" />
                </D.Close>
              }
              footer={footer}
            >
              {children}
            </DrawerSurface>
          </PortalContext.Provider>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}
