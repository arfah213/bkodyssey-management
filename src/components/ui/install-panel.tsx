import { CircleCheck, Download } from 'lucide-react'
import type { InstallState } from '../../lib/install'
import { Button } from './button'

const steps = ['Open Bkodyssey in Safari.', 'Tap Share.', 'Tap "Add to Home Screen".']

/** What the "Install app" card says. Nothing at all where installing isn't possible. */
export function InstallPanel({ state, onInstall }: { state: InstallState; onInstall: () => void }) {
  if (state === 'installed') {
    return (
      <p className="m-0 flex items-center gap-2 text-body">
        <CircleCheck size={20} strokeWidth={1.75} className="shrink-0 text-success" aria-hidden="true" />
        Installed
      </p>
    )
  }
  if (state === 'ios') {
    return (
      <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-body">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    )
  }
  if (state === 'available') {
    return (
      <>
        <p className="m-0 text-secondary text-muted">Adds Bkodyssey to your home screen or desktop, with its own icon.</p>
        <Button icon={Download} onClick={onInstall} className="self-start">
          Install Bkodyssey
        </Button>
      </>
    )
  }
  return null
}
