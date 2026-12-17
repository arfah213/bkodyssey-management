// One guard for every open form: a router supports only one blocker.
import { useEffect, useId, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { unsaved } from '../../lib/unsaved-state'
import { ConfirmDialog } from '../ui'
import { leaveOverlays } from '../../lib/overlays'


export const discardText = { title: 'Discard changes?', description: "What you typed hasn't been saved.", confirmLabel: 'Discard', cancelLabel: 'Keep editing' }

export function UnsavedProvider({ children }: { children: ReactNode }) {
  // Back button and route changes.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => unsaved.any() && currentLocation.pathname !== nextLocation.pathname)
  // Closing or reloading the tab.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (unsaved.any()) e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  return (
    <>
      {children}
      <ConfirmDialog
        {...discardText}
        destructive
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.state === 'blocked' && blocker.reset()}
        onConfirm={() => {
          unsaved.clear()
          // The dialog's own history entry has to go before the page can be left.
          leaveOverlays(() => blocker.proceed?.())
        }}
      />
    </>
  )
}

/** Registers a form as dirty. `clear` drops it before navigating after a save. */
export function useUnsaved(isDirty: boolean) {
  const id = useId()
  useEffect(() => {
    unsaved.set(id, isDirty)
    return () => unsaved.set(id, false)
  }, [id, isDirty])
  return { clear: () => unsaved.set(id, false) }
}
