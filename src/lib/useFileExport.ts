import { useEffect, useRef, useState } from 'react'
import type { ExportState } from '../components/ui/export-panel'
import { device, exportChoice } from './standalone'

type Internal = { key: string; state: ExportState; file?: File }
const idle: ExportState = { status: 'idle' }

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  // Some browsers read the blob a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * Builds a file, then offers it. `key` names what the file is made from: when it
 * changes, the file (or the one still being built) is dropped.
 */
export function useFileExport(key: string, failure: string) {
  const [stored, setStored] = useState<Internal>({ key, state: idle })
  const run = useRef(0)
  // Forgotten for good: switching back must not bring an old file with it.
  if (stored.key !== key) setStored({ key, state: idle })
  const current = stored.key === key ? stored : { key, state: idle }

  useEffect(
    () => () => {
      run.current += 1
    },
    [key],
  )

  const reset = () => {
    run.current += 1
    setStored({ key, state: idle })
  }

  const create = async (task: (cancelled: () => boolean) => Promise<File>) => {
    const id = ++run.current
    const cancelled = () => run.current !== id
    setStored({ key, state: { status: 'working', slow: false } })
    const timer = setTimeout(() => !cancelled() && setStored({ key, state: { status: 'working', slow: true } }), 1000)
    try {
      const file = await task(cancelled)
      if (!cancelled()) setStored({ key, file, state: { status: 'ready', name: file.name, size: file.size } })
    } catch (error) {
      if (import.meta.env.DEV) console.error(error)
      if (!cancelled()) setStored({ key, state: { status: 'error', message: failure } })
    } finally {
      clearTimeout(timer)
    }
  }

  const file = current.file
  const choice = file ? exportChoice(device(file)) : null
  return {
    state: current.state,
    create,
    reset,
    onCancel: reset,
    onDownload: choice?.download ? () => download(file!) : undefined,
    // Closing the share sheet rejects too; the buttons stay either way.
    onShare: choice?.share ? () => void navigator.share({ files: [file!] }).catch(() => {}) : undefined,
    notice: choice?.message ?? undefined,
  }
}
