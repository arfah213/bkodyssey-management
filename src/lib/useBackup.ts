// "Export everything", on the Settings page.
import { fetchBackupData, useRecordBackup } from './queries/reports'
import { createBackupFile } from './reports/create'
import { runBackup } from './reports/run-backup'
import { device, exportChoice } from './standalone'
import { useFileExport } from './useFileExport'
import { useToday } from './useToday'

export function useBackupExport() {
  const today = useToday()
  const record = useRecordBackup()
  const { create, ...exporter } = useFileExport('backup', "Couldn't create the backup. Check your connection and try again.")
  return {
    ...exporter,
    onCreate: () =>
      void create((cancelled) =>
        runBackup({ read: fetchBackupData, build: (data) => createBackupFile(data, today, new Date()), record: () => record.mutateAsync(), cancelled, deliverable: (file) => !exportChoice(device(file)).message }),
      ),
  }
}
