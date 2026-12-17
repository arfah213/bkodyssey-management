// The two-step export: create the file, then share or download it. iPhone only allows
// sharing straight after a tap, so building and sharing need separate taps.
import { Download, FileCheck2, Share } from 'lucide-react'
import { Fragment } from 'react'
import { fileNameParts, formatFileSize } from '../../lib/format'
import { Button } from './button'
import { InlineError } from './states'

export type ExportState =
  | { status: 'idle' }
  /** `slow` after a second, which is when Cancel appears. */
  | { status: 'working'; slow: boolean }
  | { status: 'ready'; name: string; size: number }
  | { status: 'error'; message: string }

type Actions = {
  state: ExportState
  onCreate: () => void
  onCancel: () => void
  /** Left out where the device can't share files. */
  onShare?: () => void
  /** Left out in the iPhone home-screen app. */
  onDownload?: () => void
  /** Why the file can't leave this device. */
  notice?: string
}

type Props = Actions & { label: string; primary?: boolean; disabled?: boolean; 'data-force'?: string }

function Ready({ state, onShare, onDownload, notice, primary }: Actions & { state: { name: string; size: number }; primary?: boolean }) {
  return (
    <>
      <p className="m-0 flex min-w-0 basis-full items-start gap-2 text-body">
        <FileCheck2 size={20} strokeWidth={1.75} className="mt-px shrink-0 text-success" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block [overflow-wrap:anywhere]">
            {fileNameParts(state.name).map((part, i) => (
              <Fragment key={i}>
                <span className="inline-block">{part}</span>
                <wbr />
              </Fragment>
            ))}
          </span>
          <span className="block text-secondary text-muted">Ready · {formatFileSize(state.size)}</span>
        </span>
      </p>
      {onShare && (
        <Button variant={primary ? 'primary' : 'secondary'} icon={Share} onClick={onShare}>
          Share
        </Button>
      )}
      {onDownload && (
        <Button variant={primary && !onShare ? 'primary' : 'secondary'} icon={Download} onClick={onDownload}>
          Download
        </Button>
      )}
      {notice && <p className="m-0 basis-full text-body text-muted">{notice}</p>}
    </>
  )
}

export function ExportPanel(props: Props) {
  const { state, label, primary, disabled, onCreate, onCancel } = props
  if (state.status === 'error') return <InlineError message={state.message} onRetry={onCreate} />
  return (
    <div className="flex flex-wrap items-center gap-2" role="status">
      {state.status === 'ready' ? (
        <Ready {...props} state={state} primary={primary} />
      ) : (
        <>
          <Button variant={primary ? 'primary' : 'secondary'} loading={state.status === 'working'} disabled={disabled} onClick={onCreate} data-force={props['data-force']}>
            {state.status === 'working' ? 'Creating…' : label}
          </Button>
          {state.status === 'working' && state.slow && (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </>
      )}
    </div>
  )
}
