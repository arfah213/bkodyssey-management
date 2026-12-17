import { X } from 'lucide-react'
import { Dialog as D } from 'radix-ui'
import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { BottomSheet } from './bottom-sheet'
import { IconButton } from './button'
import { usePortalContainer } from './portal'
import { useReturnFocus } from './return-focus'
import { useBackClose } from '../../lib/overlays'

type SurfaceProps = HTMLAttributes<HTMLDivElement> & { heading: ReactNode; description?: ReactNode; close?: ReactNode; footer?: ReactNode }

/** The look of a dialog, separate from its behaviour so /dev/ui can show it inline. */
export function DialogSurface({ heading, description, close, footer, body, children = body, className, ...props }: SurfaceProps & { body?: ReactNode }) {
  return (
    <div className={cn('flex max-h-[calc((100dvh-var(--keyboard,0px))*0.85)] w-full max-w-[440px] flex-col rounded-sheet hair border-line bg-surface shadow-float', className)} {...props}>
      <div className="flex items-start justify-between gap-2 px-4 pt-4">
        <div className="min-w-0">
          <div className="display text-body">{heading}</div>
          {description && <div className="pt-1 text-secondary text-muted">{description}</div>}
        </div>
        {close}
      </div>
      {children && <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-3">{children}</div>}
      <div className="flex flex-wrap justify-end gap-2 p-4">{footer}</div>
    </div>
  )
}

export type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  footer?: ReactNode
  children?: ReactNode
}

export function Dialog({ open, onOpenChange, title, description, footer, children }: DialogProps) {
  const container = usePortalContainer()
  const focus = useReturnFocus()
  useBackClose(open, () => onOpenChange(false))
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal container={container}>
        <D.Overlay className="fixed inset-0 z-40 animate-fade bg-scrim" />
        <D.Content
          {...focus}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="fixed left-1/2 top-[calc((100%-var(--keyboard,0px))/2)] z-50 flex w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 justify-center"
        >
          <DialogSurface
            className="animate-rise"
            heading={<D.Title className="m-0 text-body font-medium">{title}</D.Title>}
            description={description && <D.Description className="m-0">{description}</D.Description>}
            close={
              <D.Close asChild>
                <IconButton icon={X} label="Close" className="-mr-2 -mt-2" />
              </D.Close>
            }
            footer={footer}
          >
            {children}
          </DialogSurface>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

/** Forms: a bottom sheet on phone, a dialog on laptop (PLAN.md section 5). */
export function ResponsiveModal(props: DialogProps) {
  return useIsLaptop() ? <Dialog {...props} /> : <BottomSheet {...props} />
}
