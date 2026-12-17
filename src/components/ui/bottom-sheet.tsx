import { X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import { useRef, type HTMLAttributes, type ReactNode, type TouchEvent } from 'react'
import { cn } from '../../lib/cn'
import { IconButton } from './button'
import { usePortalContainer } from './portal'
import { useReturnFocus } from './return-focus'
import { useBackClose } from '../../lib/overlays'

type SurfaceProps = HTMLAttributes<HTMLDivElement> & { heading: ReactNode; close?: ReactNode; footer?: ReactNode; onSwipeDown?: () => void }

/** Follows a downward drag and reports it past 80px. The sheet springs back either way, so the owner can ask first. */
function useSwipeDown(onSwipeDown?: () => void) {
  const start = useRef<number | null>(null)
  const sheet = (e: TouchEvent) => e.currentTarget.parentElement!
  const offset = (e: TouchEvent) => Math.max(0, e.changedTouches[0].clientY - (start.current ?? 0))
  if (!onSwipeDown) return {}
  return {
    onTouchStart: (e: TouchEvent) => {
      start.current = e.touches[0].clientY
    },
    onTouchMove: (e: TouchEvent) => {
      sheet(e).style.transform = `translateY(${offset(e)}px)`
    },
    onTouchEnd: (e: TouchEvent) => {
      const distance = offset(e)
      sheet(e).style.transform = ''
      start.current = null
      if (distance > 80) onSwipeDown()
    },
  }
}

export function SheetSurface({ heading, close, footer, children, className, onSwipeDown, ...props }: SurfaceProps) {
  const swipe = useSwipeDown(onSwipeDown)
  return (
    <div className={cn('flex max-h-[calc((100dvh-var(--keyboard,0px))*0.9)] w-full flex-col rounded-t-sheet hair border-line bg-surface shadow-float', className)} {...props}>
      <div className="shrink-0 touch-none pt-2" {...swipe}>
        <div className="mx-auto h-1 w-9 rounded-full bg-line" aria-hidden="true" />
        <div className="flex min-h-11 items-center justify-between gap-2 pl-4 pr-2">
          <div className="display min-w-0 truncate text-body">{heading}</div>
          {close}
        </div>
      </div>
      <div className={cn('min-h-0 overflow-y-auto overscroll-contain px-4 pt-2', !footer && 'pb-[calc(16px+env(safe-area-inset-bottom))]')}>{children}</div>
      {footer && <div className="flex shrink-0 gap-2 hair-t border-line px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 *:flex-1">{footer}</div>}
    </div>
  )
}

/** Portal, scrim and sheet for use inside a Radix Dialog.Root. */
export function SheetContent({ title, footer, children, onSwipeDown, full }: { title: string; footer?: ReactNode; children?: ReactNode; onSwipeDown?: () => void; full?: boolean }) {
  const container = usePortalContainer()
  const focus = useReturnFocus()
  return (
    <D.Portal container={container}>
      <D.Overlay className="fixed inset-0 z-40 animate-fade bg-scrim" />
      <D.Content {...focus} aria-describedby={undefined} className="fixed inset-x-0 bottom-[var(--keyboard,0px)] z-50">
        <SheetSurface
          className={cn('mx-auto max-w-lg animate-sheet', full && '!h-[calc(100dvh-var(--keyboard,0px))] !max-h-none !rounded-none pt-[env(safe-area-inset-top)]')}
          heading={<D.Title className="m-0 truncate text-body font-medium">{title}</D.Title>}
          close={
            <D.Close asChild>
              <IconButton icon={X} label="Close" />
            </D.Close>
          }
          footer={footer}
          onSwipeDown={onSwipeDown}
        >
          {children}
        </SheetSurface>
      </D.Content>
    </D.Portal>
  )
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: string; footer?: ReactNode; children?: ReactNode; /** The whole screen. */ full?: boolean }

export function BottomSheet({ open, onOpenChange, title, footer, children, description, full }: Props) {
  useBackClose(open, () => onOpenChange(false))
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <SheetContent title={title} footer={footer} full={full} onSwipeDown={() => onOpenChange(false)}>
        {description && <p className="m-0 pb-3 text-secondary text-muted">{description}</p>}
        {children}
      </SheetContent>
    </D.Root>
  )
}
