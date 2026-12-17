import type { BackupData } from './backup'

/** The backup date is recorded only once there is a file, and not for a cancelled one. */
export async function runBackup(steps: {
  read: () => Promise<BackupData>
  build: (data: BackupData) => Promise<File>
  record: () => Promise<unknown>
  cancelled: () => boolean
  /** False where the finished file can't be shared or downloaded. */
  deliverable?: (file: File) => boolean
}): Promise<File> {
  const file = await steps.build(await steps.read())
  // A date that can't be saved is reported by the caller; the file is still good.
  if (!steps.cancelled() && (steps.deliverable?.(file) ?? true)) await steps.record().catch(() => {})
  return file
}
