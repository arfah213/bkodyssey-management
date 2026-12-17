import { FileText, Upload, X } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { cn } from '../../lib/cn'
import { SCRIPT_ACCEPT, SCRIPT_MAX_BYTES } from '../../lib/files'
import { formatFileSize } from '../../lib/format'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { IconButton } from './button'
import { useFieldControl } from './field'

type ChipProps = { name: string; size?: number; progress?: number; onOpen?: () => void; loading?: boolean; onRemove?: () => void; disabled?: boolean; invalid?: boolean }

/** Chosen file: name, size, remove. `progress` (0-100) draws the upload bar. */
export function FileChip({ name, size, progress, onRemove, onOpen, loading, disabled, invalid }: ChipProps) {
  const uploading = progress != null && progress < 100
  return (
    <div className={cn('rounded-control hair bg-surface px-3 py-1', invalid ? 'border-danger' : 'border-line', disabled && 'opacity-45')}>
      <div className="flex min-h-11 items-center gap-3">
        <FileText size={20} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            aria-busy={loading || undefined}
            className="min-h-11 min-w-0 flex-1 rounded-control border-0 bg-transparent p-0 text-left text-fg hov:underline prs:bg-pressed"
          >
            <span className="block truncate text-body">{name}</span>
            <span className="block text-secondary text-info">{loading ? 'Opening…' : 'Open'}</span>
          </button>
        ) : (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-body">{name}</span>
            <span className="block text-secondary text-muted">
              {size != null && formatFileSize(size)}
              {uploading && ` · uploading ${Math.round(progress)}%`}
            </span>
          </span>
        )}
        {onRemove && <IconButton icon={X} label={`Remove ${name}`} onClick={onRemove} disabled={disabled} className="-mr-2" />}
      </div>
      {uploading && (
        <div
          role="progressbar"
          aria-label={`Uploading ${name}`}
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mb-2 h-1 overflow-hidden rounded-full bg-line"
        >
          <div className="h-full rounded-full bg-fg transition-[width] duration-150" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  )
}

type Props = {
  file: { name: string; size: number } | null
  onFileChange: (file: File | null) => void
  progress?: number
  accept?: string
  maxBytes?: number
  disabled?: boolean
  invalid?: boolean
  onReject?: (message: string) => void
  'data-force'?: string
}

export function FileUpload({
  file,
  onFileChange,
  progress,
  accept = SCRIPT_ACCEPT,
  maxBytes = SCRIPT_MAX_BYTES,
  disabled,
  invalid,
  onReject,
  'data-force': force,
}: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const laptop = useIsLaptop()
  const field = useFieldControl(invalid)

  const take = (next: File | undefined) => {
    if (!next) return
    if (next.size > maxBytes) return onReject?.(`File is larger than ${formatFileSize(maxBytes)}`)
    onFileChange(next)
  }
  const drag = (over: boolean) => (e: DragEvent) => {
    e.preventDefault()
    setDragging(over && !disabled)
  }

  if (file) {
    return <FileChip name={file.name} size={file.size} progress={progress} disabled={disabled} invalid={field.invalid} onRemove={() => onFileChange(null)} />
  }

  return (
    <>
      <button
        type="button"
        {...field.aria}
        disabled={disabled}
        data-force={force}
        onClick={() => input.current?.click()}
        onDragOver={drag(true)}
        onDragLeave={drag(false)}
        onDrop={(e) => {
          drag(false)(e)
          if (!disabled) take(e.dataTransfer.files[0])
        }}
        className={cn(
          'flex min-h-20 w-full flex-col items-center justify-center gap-1 rounded-control border-[1.5px] border-dashed bg-surface px-3 py-3 text-center transition-colors duration-150',
          'hov:border-subtle prs:bg-pressed disabled:opacity-45 disabled:pointer-events-none',
          dragging ? 'border-info bg-[color-mix(in_srgb,var(--info)_10%,var(--surface))]' : field.invalid ? 'border-danger' : 'border-line',
        )}
      >
        <Upload size={20} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
        <span className="text-body">{dragging ? 'Drop to attach' : laptop ? 'Drop a file here, or click to choose' : 'Tap to choose a file'}</span>
        <span className="text-secondary text-muted">PDF, DOC, TXT or image · up to {formatFileSize(maxBytes)}</span>
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          take(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </>
  )
}
