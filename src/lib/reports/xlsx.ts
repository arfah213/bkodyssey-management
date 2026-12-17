// Excel files. Imported only when one is created.
import ExcelJS from 'exceljs'
import { colors } from './words'
import type { ReportModel } from './build-report'

export type CellType = 'text' | 'money' | 'int' | 'number' | 'date' | 'datetime' | 'percent' | 'bool'
export type Column = { header: string; type: CellType; width?: number }
/** Raw values: numbers, booleans, 'yyyy-MM-dd' days, ISO timestamps or text. */
export type Value = string | number | boolean | Date | null | undefined
export type Sheet = { name: string; columns: Column[]; rows: Value[][]; total?: Value[] }

const MONEY = '"Rs "#,##0'
const formats: Partial<Record<CellType, string>> = { money: MONEY, date: 'd mmm yyyy', datetime: 'd mmm yyyy hh:mm', percent: '0%', int: '0' }
const widths: Record<CellType, number> = { text: 22, money: 15, int: 10, number: 12, date: 13, datetime: 18, percent: 11, bool: 9 }
/** Excel's limit for one cell. */
export const CELL_LIMIT = 32767

const argb = (hex: string) => `FF${hex.slice(1)}`

/**
 * A value as Excel should hold it. Text is always a plain string, never `{ formula }`,
 * so a client called `=1+1` stays text.
 */
export function cellValue(value: Value, type: CellType): ExcelJS.CellValue {
  if (value == null || value === '') return null
  if (value instanceof Date) return value
  // Excel dates have no zone: the calendar day, or the UTC clock time, is written as it is.
  if (type === 'date') return new Date(`${String(value).slice(0, 10)}T00:00:00Z`)
  if (type === 'datetime') return new Date(String(value))
  if (type === 'money' || type === 'int' || type === 'number' || type === 'percent') return Number(value)
  if (type === 'bool') return Boolean(value)
  return String(value)
}

/** Splits text too long for one cell, so nothing is lost. */
function continued(sheet: Sheet): Sheet {
  const columns = [...sheet.columns]
  const rows = sheet.rows.map((row) => [...row])
  for (let c = 0; c < sheet.columns.length; c++) {
    const parts = Math.max(1, ...rows.map((r) => (typeof r[c] === 'string' ? Math.ceil((r[c] as string).length / CELL_LIMIT) : 1)))
    for (let extra = 1; extra < parts; extra++) {
      const index = columns.length
      columns.push({ header: `${sheet.columns[c].header} (continued ${extra})`, type: 'text' })
      for (const row of rows) row[index] = typeof row[c] === 'string' ? (row[c] as string).slice(extra * CELL_LIMIT, (extra + 1) * CELL_LIMIT) : null
    }
    if (parts > 1) for (const row of rows) if (typeof row[c] === 'string') row[c] = (row[c] as string).slice(0, CELL_LIMIT)
  }
  return { ...sheet, columns, rows }
}

export function addSheet(workbook: ExcelJS.Workbook, source: Sheet) {
  const sheet = continued(source)
  const out = workbook.addWorksheet(sheet.name, { views: [{ state: 'frozen', ySplit: 1 }] })
  out.columns = sheet.columns.map((c) => ({ width: c.width ?? widths[c.type] }))
  const header = out.addRow(sheet.columns.map((c) => c.header))
  header.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(colors.ink) } }
    cell.font = { bold: true, color: { argb: argb(colors.white) } }
  })
  const add = (values: Value[], bold = false) => {
    const row = out.addRow(sheet.columns.map((c, i) => cellValue(values[i], c.type)))
    sheet.columns.forEach((c, i) => {
      const cell = row.getCell(i + 1)
      if (formats[c.type]) cell.numFmt = formats[c.type]!
      cell.alignment = { vertical: 'top', wrapText: c.type === 'text' }
      if (bold) cell.font = { bold: true }
    })
    return row
  }
  for (const row of sheet.rows) add(row)
  out.autoFilter = { from: { row: 1, column: 1 }, to: { row: Math.max(1, sheet.rows.length + 1), column: sheet.columns.length } }
  // Below the filtered block, so sorting never moves the total into the data.
  if (sheet.total) add(sheet.total, true)
  return out
}

export async function writeWorkbook(sheets: Sheet[]): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Bkodyssey'
  for (const sheet of sheets) addSheet(workbook, sheet)
  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer
}

const t = (header: string, width?: number): Column => ({ header, type: 'text', width })
const m = (header: string): Column => ({ header, type: 'money' })
const d = (header: string): Column => ({ header, type: 'date' })

/** The same content as the PDF, one sheet per part. */
export function reportSheets(report: ReportModel): Sheet[] {
  // Excel has no time zones, so "Created" is written as the local clock reading.
  const local = new Date(report.createdAt.getTime() - report.createdAt.getTimezoneOffset() * 60_000)
  const summary: Array<[string, Value, CellType]> = [
    ['Business', report.businessName, 'text'],
    ['From', report.range.from, 'date'],
    ['To', report.range.to, 'date'],
    ['Created', local, 'datetime'],
    ...report.summary.map((i): [string, Value, CellType] => [i.label, i.value ?? (i.kind === 'percent' ? '–' : null), i.kind === 'money' ? 'money' : i.kind === 'percent' ? (i.value == null ? 'text' : 'percent') : 'int']),
    ...(report.footer ? [['Footer', report.footer, 'text'] as [string, Value, CellType]] : []),
  ]
  return [
    // Types differ per row here, so each value is prepared before the sheet is written.
    { name: 'Summary', columns: [t('Item', 24), { header: 'Value', type: 'text', width: 30 }], rows: summary.map(([label, value]) => [label, value]), types: summary.map(([, , type]) => type) } as Sheet,
    {
      name: 'Projects',
      columns: [t('Client'), t('Project'), t('Package'), { header: 'Ads', type: 'int', width: 7 }, t('Stage', 15), d('Inquiry'), d('Locked'), d('Delivered'), m('Net price'), m('Paid'), m('Balance')],
      rows: report.projects.map((p) => [p.client, p.project, p.package, p.ads, p.stage.text, p.inquiry, p.locked, p.delivered, p.net, p.paid, p.balance]),
      total: ['Total', null, null, null, null, null, null, null, report.projectTotals.net, report.projectTotals.paid, report.projectTotals.balance],
    },
    {
      name: 'Payments',
      columns: [d('Date'), t('Client'), t('Project'), t('Kind', 12), t('Method', 16), t('Reference'), m('Amount')],
      rows: report.payments.map((p) => [p.date, p.client, p.project, p.kind, p.method, p.reference, p.amount]),
      total: ['Total', null, null, null, null, null, report.paymentsTotal],
    },
    {
      name: 'Outstanding',
      columns: [t('Client'), t('Project'), t('Stage', 15), t('Payment', 15), m('Net price'), m('Paid'), m('Balance')],
      rows: report.outstanding.map((p) => [p.client, p.project, p.stage.text, p.status.text, p.net, p.paid, p.balance]),
      total: ['Total', null, null, null, report.outstandingTotals.net, report.outstandingTotals.paid, report.outstandingTotals.balance],
    },
  ]
}

export async function buildReportWorkbook(report: ReportModel): Promise<ArrayBuffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Bkodyssey'
  const [summary, ...tables] = reportSheets(report)
  const sheet = addSheet(workbook, summary)
  // The value column mixes money, counts, dates and a percentage.
  const types = (summary as Sheet & { types: CellType[] }).types
  summary.rows.forEach((row, i) => {
    const cell = sheet.getCell(i + 2, 2)
    cell.value = cellValue(row[1], types[i])
    cell.numFmt = formats[types[i]] ?? 'General'
    cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: types[i] === 'text' }
  })
  for (const table of tables) addSheet(workbook, table)
  return (await workbook.xlsx.writeBuffer()) as ArrayBuffer
}
