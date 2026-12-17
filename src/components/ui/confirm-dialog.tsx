import { AlertDialog as A } from 'radix-ui'
import type { ReactNode } from 'react'
import { Button } from './button'
import { DialogSurface } from './dialog'
import { usePortalContainer } from './portal'
import { useReturnFocus } from './return-focus'
import { useBackClose } from '../../lib/overlays'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  /** Options under the description. */
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  destructive?: boolean
  loading?: boolean
  error?: string
  /** Confirm is off, e.g. while counting or offline. */
  disabled?: boolean
}

/** Replaces confirm(). Stays open while loading; the caller closes it on success. */
export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm, destructive, loading, error, disabled, cancelLabel = 'Cancel', children }: Props) {
  const container = usePortalContainer()
  const focus = useReturnFocus()
  // Back means "keep editing" or "cancel"; not while the action is under way.
  useBackClose(open, () => !loading && onOpenChange(false))
  return (
    <A.Root open={open} onOpenChange={onOpenChange}>
      <A.Portal container={container}>
        <A.Overlay className="fixed inset-0 z-40 animate-fade bg-scrim" />
        <A.Content {...focus} className="fixed left-1/2 top-[calc((100%-var(--keyboard,0px))/2)] z-50 flex w-[calc(100%-32px)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 justify-center">
          <DialogSurface
            className="animate-rise !max-w-[440px]"
            heading={<A.Title className="m-0 text-body font-medium">{title}</A.Title>}
            description={<A.Description className="m-0">{description}</A.Description>}
            body={children}
            footer={
              <>
                {error && (
                  <p role="alert" className="m-0 w-full text-secondary text-danger">
                    {error}
                  </p>
                )}
                <A.Cancel asChild>
                  <Button variant="ghost" disabled={loading}>
                    {cancelLabel}
                  </Button>
                </A.Cancel>
                <Button variant={destructive ? 'destructive' : 'primary'} loading={loading} disabled={disabled} onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </>
            }
          />
        </A.Content>
      </A.Portal>
    </A.Root>
  )
}
