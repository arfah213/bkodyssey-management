import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import { ConfirmDialog } from '../ui'

type Props = {
  title: string
  /** Undefined while the counts are loading; Delete stays off until then. */
  consequence: string | undefined
  countFailed?: boolean
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}

/** Mounted only while open. */
export function DeleteDialog({ title, consequence, countFailed, loading, onConfirm, onClose }: Props) {
  const online = useOnline()
  const description = countFailed
    ? "Couldn't count what would be deleted. Close this and try again."
    : !online
      ? `${OFFLINE_REASON}. Deleting is off until you reconnect.`
      : (consequence ?? 'Counting what will be deleted…')
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !loading && onClose()}
      title={title}
      description={description}
      confirmLabel="Delete"
      destructive
      loading={loading}
      disabled={!online || consequence === undefined}
      onConfirm={onConfirm}
    />
  )
}
