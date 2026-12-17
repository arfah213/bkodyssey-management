// The report as an A4 PDF (PLAN.md section 6.10). Imported only when one is created.
import { jsPDF } from 'jspdf'
import autoTable, { type CellDef, type UserOptions } from 'jspdf-autotable'
import { format } from 'date-fns'
import { formatDate, formatRs, plural } from '../format'
import type { ReportModel, SummaryItem, Word } from './build-report'
import { colors } from './words'

export type PdfAssets = {
  /** Archivo Regular and SemiBold TTF files, base64. */
  regular: string
  semibold: string
  /** The mark as a PNG data URL. */
  logo: string
}

const MARGIN = 15
const WIDTH = 210
const HEIGHT = 297

export const summaryText = ({ value, kind }: SummaryItem) =>
  value == null ? '–' : kind === 'money' ? formatRs(value) : kind === 'percent' ? `${Math.round(value * 100)}%` : String(value)

type Cell = string | CellDef
const money = (value: number | null): string => formatRs(value) || '–'
const date = (value: string | null) => formatDate(value) || '–'
const word = ({ text, tone }: Word): CellDef => ({ content: text, styles: { textColor: colors[tone] } })

export function buildPdf(report: ReportModel, assets: PdfAssets): ArrayBuffer {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.addFileToVFS('Archivo-Regular.ttf', assets.regular)
  doc.addFont('Archivo-Regular.ttf', 'Archivo', 'normal')
  doc.addFileToVFS('Archivo-SemiBold.ttf', assets.semibold)
  doc.addFont('Archivo-SemiBold.ttf', 'Archivo', 'bold')
  doc.setProperties({ title: `${report.businessName} report, ${report.rangeText}` })

  const write = (text: string, x: number, y: number, size: number, style: 'normal' | 'bold' = 'normal', color: string = colors.text) => {
    doc.setFont('Archivo', style)
    doc.setFontSize(size)
    doc.setTextColor(color)
    doc.text(text, x, y)
  }

  // ---- header, first page only
  doc.addImage(assets.logo, 'PNG', MARGIN, MARGIN, 16, 16)
  write(report.businessName, MARGIN + 21, MARGIN + 5.5, 16, 'bold')
  write(`Report · ${report.rangeText}`, MARGIN + 21, MARGIN + 11, 10)
  write(`Created ${format(report.createdAt, 'd MMM yyyy, h:mm')} ${format(report.createdAt, 'a').toLowerCase()}`, MARGIN + 21, MARGIN + 15.5, 9, 'normal', colors.muted)
  doc.setDrawColor(colors.brand)
  doc.setLineWidth(0.8)
  doc.line(MARGIN, MARGIN + 20, WIDTH - MARGIN, MARGIN + 20)

  // ---- summary grid
  let y = MARGIN + 28
  write('Summary', MARGIN, y, 12, 'bold')
  y += 6
  const column = (WIDTH - MARGIN * 2) / 4
  report.summary.forEach((item, i) => {
    const x = MARGIN + (i % 4) * column
    const row = y + Math.floor(i / 4) * 11
    write(item.label, x, row, 8, 'normal', colors.muted)
    write(summaryText(item), x, row + 5, 11, 'bold')
  })
  y += Math.ceil(report.summary.length / 4) * 11 + 4

  // ---- tables
  const table = (title: string, empty: string, head: string[], body: Cell[][], foot: string[], numeric: number[], columnStyles: UserOptions['columnStyles']) => {
    // A heading is never left alone at the bottom of a page.
    if (y > HEIGHT - 55) {
      doc.addPage()
      y = MARGIN + 4
    }
    write(title, MARGIN, y, 12, 'bold')
    y += 3
    if (!body.length) {
      write(empty, MARGIN, y + 5, 9, 'normal', colors.muted)
      y += 14
      return
    }
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      foot: [foot],
      theme: 'plain',
      showHead: 'everyPage',
      showFoot: 'lastPage',
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: 22 },
      styles: { font: 'Archivo', fontSize: 7, textColor: colors.text, cellPadding: { top: 1.4, bottom: 1.4, left: 1, right: 1 }, lineColor: colors.border, overflow: 'linebreak', valign: 'top' },
      headStyles: { fillColor: colors.band, fontStyle: 'bold' },
      bodyStyles: { lineWidth: { bottom: 0.15 } },
      footStyles: { fontStyle: 'bold', lineWidth: { top: 0.3 }, lineColor: colors.text },
      columnStyles,
      didParseCell: (cell) => {
        if (numeric.includes(cell.column.index)) cell.cell.styles.halign = 'right'
      },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
  }

  // Fixed widths for numbers and dates; names take the rest and wrap.
  const fixed = (entries: Array<[number, number]>) => Object.fromEntries(entries.map(([i, w]) => [i, { cellWidth: w }]))

  table(
    'Projects',
    'No projects in this range.',
    ['Client', 'Project', 'Package', 'Ads', 'Stage', 'Inquiry', 'Locked', 'Delivered', 'Net price', 'Paid', 'Balance'],
    report.projects.map((p) => [p.client, p.project, p.package, String(p.ads ?? '–'), word(p.stage), date(p.inquiry), date(p.locked), date(p.delivered), money(p.net), money(p.paid), money(p.balance)]),
    [`${plural(report.projects.length, 'project')}`, '', '', '', '', '', '', 'Total', money(report.projectTotals.net), money(report.projectTotals.paid), money(report.projectTotals.balance)],
    [3, 8, 9, 10],
    fixed([[3, 7], [4, 15], [5, 16.5], [6, 16.5], [7, 16.5], [8, 17], [9, 17], [10, 17]]),
  )
  table(
    'Payments',
    'No payments in this range.',
    ['Date', 'Client', 'Project', 'Kind', 'Method', 'Reference', 'Amount'],
    report.payments.map((p) => [date(p.date), p.client, p.project, p.kind || '–', p.method || '–', p.reference || '–', money(p.amount)]),
    [`${plural(report.payments.length, 'payment')}`, '', '', '', '', 'Total', money(report.paymentsTotal)],
    [6],
    fixed([[0, 17], [3, 15], [4, 22], [5, 30], [6, 24]]),
  )
  table(
    'Outstanding balances',
    'Nothing is outstanding.',
    ['Client', 'Project', 'Stage', 'Payment', 'Net price', 'Paid', 'Balance'],
    report.outstanding.map((p) => [p.client, p.project, word(p.stage), word(p.status), money(p.net), money(p.paid), money(p.balance)]),
    [`${plural(report.outstanding.length, 'project')}`, '', '', 'Total', money(report.outstandingTotals.net), money(report.outstandingTotals.paid), money(report.outstandingTotals.balance)],
    [4, 5, 6],
    fixed([[2, 20], [3, 21], [4, 22], [5, 22], [6, 22]]),
  )

  // ---- footer on every page, once the page count is known
  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page)
    if (report.footer) {
      doc.setFont('Archivo', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(colors.muted)
      doc.text((doc.splitTextToSize(report.footer, 140) as string[]).slice(0, 3), MARGIN, HEIGHT - 12)
    }
    doc.setFont('Archivo', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(colors.muted)
    doc.text(`Page ${page} of ${pages}`, WIDTH - MARGIN, HEIGHT - 12, { align: 'right' })
  }
  return doc.output('arraybuffer')
}
