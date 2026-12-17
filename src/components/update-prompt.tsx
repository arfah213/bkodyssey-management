import { useEffect, useRef, useState } from 'react'
import { watchForUpdate } from '../lib/pwa'
import { requestReload, unsaved } from '../lib/unsaved-state'
import { ConfirmDialog, useToast } from './ui'

export const UPDATE_MESSAGE = 'A new version is ready.'

export function UpdatePrompt() {
  const toast = useToast()
  const apply = useRef<(() => void) | null>(null)
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return
    let offered = false
    void watchForUpdate(
      (reload) => {
        apply.current = reload
        if (offered) return
        offered = true
        toast({ kind: 'update', message: UPDATE_MESSAGE, action: { label: 'Reload', onClick: () => requestReload(() => apply.current?.(), () => setAsking(true)) } })
      },
      navigator.serviceWorker,
      () => window.location.reload(),
    ).catch(() => {})
  }, [toast])

  return (
    <ConfirmDialog
      title="Reload and lose what you typed?"
      description="Save or close the form first if you want to keep it."
      confirmLabel="Reload"
      destructive
      open={asking}
      onOpenChange={setAsking}
      onConfirm={() => {
        unsaved.clear()
        apply.current?.()
      }}
    />
  )
}
