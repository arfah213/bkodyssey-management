// Loads the file libraries and fonts only when a file is actually asked for.
import type { ReportModel } from './build-report'
import { backupSheets, type BackupData } from './backup'
import { backupFileName, reportFileName } from './ranges'

export const fileTypes = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const

export type Format = 'pdf' | 'xlsx'

async function base64(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not load ${url}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

async function pdf(report: ReportModel): Promise<ArrayBuffer> {
  const [{ buildPdf }, regular, semibold, logo] = await Promise.all([
    import('./pdf'),
    import('../../assets/fonts/Archivo-Regular.ttf?url').then((m) => base64(m.default)),
    import('../../assets/fonts/Archivo-SemiBold.ttf?url').then((m) => base64(m.default)),
    import('../../assets/report-logo.png?url').then((m) => base64(m.default)),
  ])
  return buildPdf(report, { regular, semibold, logo: `data:image/png;base64,${logo}` })
}

export async function createReportFile(report: ReportModel, format: Format): Promise<File> {
  const data = format === 'pdf' ? await pdf(report) : await (await import('./xlsx')).buildReportWorkbook(report)
  return new File([data], reportFileName(report.range, format), { type: fileTypes[format] })
}

export async function createBackupFile(data: BackupData, today: string, createdAt: Date): Promise<File> {
  const { writeWorkbook } = await import('./xlsx')
  return new File([await writeWorkbook(backupSheets(data, createdAt))], backupFileName(today), { type: fileTypes.xlsx })
}
