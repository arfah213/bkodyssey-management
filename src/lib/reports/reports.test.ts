// Ranges, the report model, both file formats and the backup.
import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it, vi } from 'vitest'
import { everything } from '../paging'
import { fixtureBackup, fixtureData, fixtureRange, fixtureSettings } from './fixtures'
import { backupSheets, tableNames } from './backup'
import { buildReport, sum } from './build-report'
import { buildPdf } from './pdf'
import { runBackup } from './run-backup'
import { backupFileName, customProblem, presetRange, rangeLabel, reportFileName } from './ranges'
import { buildReportWorkbook, CELL_LIMIT, writeWorkbook } from './xlsx'

const assets = {
  regular: readFileSync('src/assets/fonts/Archivo-Regular.ttf').toString('base64'),
  semibold: readFileSync('src/assets/fonts/Archivo-SemiBold.ttf').toString('base64'),
  logo: `data:image/png;base64,${readFileSync('src/assets/report-logo.png').toString('base64')}`,
}
const created = new Date(2026, 11, 17, 16, 5)
const report = buildReport(fixtureData(), fixtureRange, fixtureSettings, created)

describe('ranges', () => {
  it('runs a week from Monday to Sunday, across months and years', () => {
    expect(presetRange('week', '2026-12-17')).toEqual({ from: '2026-12-14', to: '2026-12-20' })
    expect(presetRange('week', '2026-12-02')).toEqual({ from: '2026-11-30', to: '2026-12-06' })
    expect(presetRange('week', '2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' })
    expect(presetRange('week', '2026-12-20')).toEqual({ from: '2026-12-14', to: '2026-12-20' })
  })
  it('uses calendar months', () => {
    expect(presetRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(presetRange('last-month', '2027-01-15')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(presetRange('last-month', '2028-03-31')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
  it('limits a custom range to 366 days, in order', () => {
    expect(customProblem('2026-01-02', '2026-01-01')).toMatch(/before/)
    expect(customProblem('2026-01-01', '2026-01-01')).toBeNull()
    expect(customProblem('2028-01-01', '2028-12-31')).toBeNull()
    expect(customProblem('2027-01-01', '2028-01-01')).toBeNull()
    expect(customProblem('2027-01-01', '2028-01-02')).toMatch(/366/)
  })
  it('names the files', () => {
    expect(reportFileName(fixtureRange, 'pdf')).toBe('Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf')
    expect(backupFileName('2026-12-17')).toBe('Bkodyssey-Backup-2026-12-17.xlsx')
    expect(rangeLabel(fixtureRange)).toBe('1 Dec 2026 – 31 Dec 2026')
  })
})

describe('report model', () => {
  it('lists a project for being asked about, agreed or delivered in the range, newest first', () => {
    expect(report.projects.map((p) => p.project)).toEqual(['Delivered in range', 'Locked in range', 'Asked in range'])
  })
  it('totals payments to Collected and balances to Outstanding', () => {
    expect(report.paymentsTotal).toBe(fixtureData().summary.collected)
    expect(report.outstandingTotals.balance).toBe(fixtureData().summary.outstanding_now)
  })
  it('sorts payments by date and balances largest first', () => {
    expect(report.payments.map((p) => p.date)).toEqual(['2026-12-02', '2026-12-09'])
    expect(report.outstanding.map((p) => p.balance)).toEqual([...report.outstanding.map((p) => p.balance)].sort((a, b) => b - a))
    expect(report.outstanding.some((p) => p.project === 'Old but unpaid')).toBe(true)
  })
  it('takes the summary as given and shows an empty conversion as such', () => {
    const data = fixtureData()
    data.summary = { ...data.summary, collected: 1, conversion: null }
    const model = buildReport(data, fixtureRange, fixtureSettings, created)
    expect(model.summary.find((i) => i.label === 'Collected')!.value).toBe(1)
    expect(model.summary.find((i) => i.label === 'Conversion')!.value).toBeNull()
  })
  it('adds money without drifting', () => expect(sum([0.1, 0.2, null])).toBe(0.3))
})

async function pages(data: ArrayBuffer): Promise<string[]> {
  const doc = await getDocument({ data: new Uint8Array(data), useSystemFonts: false, verbosity: 0 }).promise
  const out: string[] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent()
    out.push(content.items.map((item) => ('str' in item ? item.str : '')).join(' ').replace(/\s+/g, ' '))
  }
  return out
}

describe('PDF', () => {
  it('has the header, totals and a page number on every page', async () => {
    const [first] = await pages(buildPdf(report, assets))
    for (const text of ['Bkodyssey Studios', 'Report · 1 Dec 2026 – 31 Dec 2026', 'Created 17 Dec 2026, 4:05 pm', 'Summary', 'Conversion', '50%', 'Projects', 'Payments', 'Outstanding balances', 'Thank you for reading.', 'Page 1 of 1']) {
      expect(first).toContain(text)
    }
    expect(first).toContain('Total Rs 35,000')
    expect(first).toContain('Total')
  })
  it('numbers pages and repeats table headers', async () => {
    const data = fixtureData()
    data.payments = Array.from({ length: 120 }, (_, i) => ({ ...data.payments[0], id: `m${i}` }))
    const text = await pages(buildPdf(buildReport(data, fixtureRange, fixtureSettings, created), assets))
    expect(text.length).toBeGreaterThan(2)
    text.forEach((page, i) => expect(page).toContain(`Page ${i + 1} of ${text.length}`))
    expect(text[1]).toContain('Reference')
    expect(text[0]).toContain('Created')
    expect(text[1]).not.toContain('Created 17 Dec')
  })
  it('says so when a table is empty, and shows a dash for no conversion', async () => {
    const empty = fixtureData()
    empty.projects = []
    empty.payments = []
    empty.summary = { ...empty.summary, conversion: null }
    const [first] = await pages(buildPdf(buildReport(empty, fixtureRange, { business_name: null, report_footer: null }, created), assets))
    for (const text of ['No projects in this range.', 'No payments in this range.', 'Nothing is outstanding.', 'Conversion –']) expect(first).toContain(text)
  })
  it('keeps a long name whole', async () => {
    const data = fixtureData()
    data.projects[0].client_name = 'Abdul Rehman Muhammad Ibrahim Siddiqui of the Northern Trading Company'
    const [first] = await pages(buildPdf(buildReport(data, fixtureRange, fixtureSettings, created), assets))
    for (const part of ['Abdul', 'Ibrahim', 'Northern', 'Company']) expect(first).toContain(part)
  })
})

const load = async (data: ArrayBuffer) => {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(data)
  return workbook
}

describe('Excel report', () => {
  it('has the four sheets with frozen, filtered, ink headers', async () => {
    const book = await load(await buildReportWorkbook(report))
    expect(book.worksheets.map((s) => s.name)).toEqual(['Summary', 'Projects', 'Payments', 'Outstanding'])
    for (const sheet of book.worksheets) {
      expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
      expect(sheet.autoFilter).toBeTruthy()
      expect(sheet.getCell('A1').fill).toMatchObject({ fgColor: { argb: 'FF020712' } })
      expect(sheet.getCell('A1').font.color).toMatchObject({ argb: 'FFFFFFFF' })
    }
  })
  it('stores real numbers, dates and percentages', async () => {
    const book = await load(await buildReportWorkbook(report))
    const payments = book.getWorksheet('Payments')!
    expect(payments.getCell('A2').value).toEqual(new Date('2026-12-02T00:00:00Z'))
    expect(payments.getCell('A2').numFmt).toBe('d mmm yyyy')
    expect(payments.getCell('G2').value).toBe(10000)
    expect(payments.getCell('G2').numFmt).toBe('"Rs "#,##0')
    // The total is a value worked out in code, not a formula.
    expect(payments.getCell('G4').value).toBe(35000)
    const summary = book.getWorksheet('Summary')!
    const row = (label: string) => summary.getRows(2, summary.rowCount - 1)!.find((r) => r.getCell(1).value === label)!.getCell(2)
    expect(row('Conversion').value).toBe(0.5)
    expect(row('Conversion').numFmt).toBe('0%')
    expect(row('Collected').value).toBe(35000)
    expect(row('From').value).toEqual(new Date('2026-12-01T00:00:00Z'))
  })
  it('keeps a name like =1+1 as text', async () => {
    const data = fixtureData()
    data.projects[0].client_name = '=1+1'
    const book = await load(await buildReportWorkbook(buildReport(data, fixtureRange, fixtureSettings, created)))
    const cells = book.getWorksheet('Projects')!.getColumn(1).values
    expect(cells).toContain('=1+1')
    const found = book.getWorksheet('Projects')!.getRows(2, 3)!.map((r) => r.getCell(1)).find((c) => c.value === '=1+1')!
    expect(found.type).toBe(ExcelJS.ValueType.String)
    expect(found.formula).toBeUndefined()
  })
})

describe('backup', () => {
  it('has a sheet per table with matching counts, the files and a read me', async () => {
    const data = fixtureBackup()
    const book = await load(await writeWorkbook(backupSheets(data, created)))
    expect(book.worksheets.map((s) => s.name)).toEqual(['Read me', ...tableNames, 'Files'])
    for (const name of tableNames) expect(book.getWorksheet(name)!.actualRowCount - 1).toBe(data.tables[name].length)
    const files = book.getWorksheet('Files')!
    expect(files.getRow(2).values).toEqual([undefined, 'u/p1/a.pdf', 'script.pdf', 2048, 'Ayesha Khan', 'Delivered in range', 'p1'])
    const readme = book.getWorksheet('Read me')!.getColumn(1).values.join(' ')
    expect(readme).toContain('Script files are not included')
    const projects = book.getWorksheet('projects')!
    const column = (name: string) => (projects.getRow(1).values as string[]).indexOf(name)
    expect(projects.getRow(2).getCell(column('ad_types')).value).toBe('Reel, Story')
    expect(projects.getRow(2).getCell(column('id')).value).toBe('p1')
    expect(projects.getRow(2).getCell(column('total_price')).numFmt).toBe('"Rs "#,##0')
    expect(projects.getRow(2).getCell(column('created_at')).value).toEqual(new Date('2026-12-01T05:00:00.000Z'))
  })
  it('loses nothing from text longer than one cell', async () => {
    const data = fixtureBackup()
    const body = `${'a'.repeat(CELL_LIMIT)}tail`
    data.tables.scripts[0].body = body
    const sheet = (await load(await writeWorkbook(backupSheets(data, created)))).getWorksheet('scripts')!
    const header = sheet.getRow(1).values as string[]
    const joined = String(sheet.getRow(2).getCell(header.indexOf('body')).value) + String(sheet.getRow(2).getCell(header.indexOf('body (continued 1)')).value)
    expect(joined).toBe(body)
  })
})

describe('paging', () => {
  it('reads 2,500 rows in steps of 1,000 until a short page', async () => {
    const rows = Array.from({ length: 2500 }, (_, i) => i)
    const asked: Array<[number, number]> = []
    const all = await everything((from, to) => {
      asked.push([from, to])
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null })
    })
    expect(all).toEqual(rows)
    expect(asked).toEqual([[0, 999], [1000, 1999], [2000, 2999]])
  })
  it('asks once more after a full last page, and passes an error on halfway', async () => {
    let calls = 0
    await everything((from) => Promise.resolve({ data: from ? [] : Array(1000).fill(0), error: (calls++, null) }))
    expect(calls).toBe(2)
    await expect(everything((from) => Promise.resolve(from ? { data: null, error: new Error('lost') } : { data: Array(1000).fill(0), error: null }))).rejects.toThrow('lost')
  })
})

describe('backup date', () => {
  const file = new File(['x'], 'b.xlsx')
  const steps = (over: Partial<Parameters<typeof runBackup>[0]> = {}) => ({
    read: () => Promise.resolve(fixtureBackup()),
    build: () => Promise.resolve(file),
    record: vi.fn(() => Promise.resolve()),
    cancelled: () => false,
    ...over,
  })
  it('is recorded once, after the file exists', async () => {
    const order: string[] = []
    await runBackup({ read: async () => (order.push('read'), fixtureBackup()), build: async () => (order.push('build'), file), record: async () => order.push('record'), cancelled: () => false })
    expect(order).toEqual(['read', 'build', 'record'])
  })
  it('is not recorded when reading fails halfway, building fails or it was cancelled', async () => {
    const halfway = async () => {
      await everything((from) => Promise.resolve(from ? { data: null, error: new Error('lost') } : { data: Array(1000).fill({}), error: null }))
      return fixtureBackup()
    }
    for (const over of [{ read: halfway }, { build: () => Promise.reject(new Error('no memory')) }]) {
      const s = steps(over)
      await expect(runBackup(s)).rejects.toThrow()
      expect(s.record).not.toHaveBeenCalled()
    }
    const cancelled = steps({ cancelled: () => true })
    await runBackup(cancelled)
    expect(cancelled.record).not.toHaveBeenCalled()
  })
  it('still hands over the file when the date cannot be saved', async () => {
    await expect(runBackup(steps({ record: vi.fn(() => Promise.reject(new Error('offline'))) }))).resolves.toBe(file)
  })
})
