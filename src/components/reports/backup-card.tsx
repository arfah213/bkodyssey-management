// Export everything, on the Settings page.
import type { Settings } from '../../lib/queries/settings'
import { backupDate } from '../../lib/reports/backup-due'
import { useBackupExport } from '../../lib/useBackup'
import { Card } from '../layout/card'
import { ExportPanel } from '../ui/export-panel'

export function BackupCard({ settings }: { settings: Settings }) {
  const backup = useBackupExport()
  return (
    <Card title="Backup">
      <div>
        <p className="m-0 text-body">Last backup: {backupDate(settings.last_backup_at)}</p>
        <p className="m-0 text-secondary text-muted">One Excel file with everything. Script files aren't included.</p>
      </div>
      <ExportPanel {...backup} label="Export everything" />
    </Card>
  )
}
