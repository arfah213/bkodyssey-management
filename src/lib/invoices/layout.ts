// Where everything goes on the invoice, in pt from the top-left of A4. The PDF and the
// on-screen preview both draw this list, so they can't drift apart. Positions are read
// from the owner's reference (docs/reference/invoice-reference.pdf).
import { amountOf, longDate, pkr, printable, totalOf, type InvoiceDoc } from './model'

export const PAGE = { width: 595.28, height: 841.89 }
export const colors = { ink: '#17243a', blue: '#315b8a', muted: '#5b6573', line: '#d8e0e8', fill: '#eef3f8' } as const

export type Op =
  | { t: 'text'; x: number; y: number; text: string; size: number; bold: boolean; color: string; align?: 'right' | 'center' }
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; width: number }
  | { t: 'logo'; x: number; y: number; size: number }
  | { t: 'watermark'; text: string }

export type Measure = (text: string, size: number, bold: boolean) => number

const LEFT = 51.02
const WIDTH = 493.23
const RIGHT = LEFT + WIDTH
const TEXT_LEFT = 57.02
const TEXT_WIDTH = 481
const META = [LEFT, LEFT + 164.41, LEFT + 311.81]
const TABLE = [LEFT, LEFT + 249.45, LEFT + 300.48, LEFT + 391.18]
/** Nothing is drawn below this; the page number sits under it. */
const BOTTOM = 800

/** Breaks into lines no wider than `width`; a word longer than a line is split. */
export function wrap(text: string, width: number, size: number, bold: boolean, measure: Measure, firstWidth = width): string[] {
  const lines: string[] = []
  const limit = () => (lines.length ? width : firstWidth)
  for (const paragraph of printable(text).split('\n')) {
    let line = ''
    for (let word of paragraph.split(' ').filter(Boolean)) {
      const joined = line ? `${line} ${word}` : word
      if (measure(joined, size, bold) <= limit()) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      while (measure(word, size, bold) > limit() && word.length > 1) {
        let n = word.length - 1
        while (n > 1 && measure(word.slice(0, n), size, bold) > limit()) n--
        lines.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    if (line) lines.push(line)
  }
  return lines
}

export function layoutInvoice(invoice: InvoiceDoc, measure: Measure): Op[][] {
  const pages: Op[][] = [[]]
  let ops = pages[0]
  const newPage = () => {
    ops = []
    pages.push(ops)
  }
  const text = (value: string, x: number, y: number, size: number, bold = false, color: string = colors.ink, align?: 'right' | 'center') => {
    if (value) ops.push({ t: 'text', x, y, text: printable(value), size, bold, color, ...(align && { align }) })
  }
  const rect = (y: number, h: number, fill: string) => ops.push({ t: 'rect', x: LEFT, y, w: WIDTH, h, fill })
  const line = (x1: number, y1: number, x2: number, y2: number, width: number) => ops.push({ t: 'line', x1, y1, x2, y2, width })
  /** The outer border and the column lines of a table section. */
  const grid = (top: number, bottom: number, columns: number[], headerHeight?: number) => {
    line(LEFT, top, RIGHT, top, 0.6)
    line(LEFT, bottom, RIGHT, bottom, 0.6)
    line(LEFT, bottom, LEFT, top, 0.6)
    line(RIGHT, bottom, RIGHT, top, 0.6)
    if (headerHeight) line(LEFT, top + headerHeight, RIGHT, top + headerHeight, 0.4)
    for (const x of columns.slice(1)) line(x, bottom, x, top, 0.4)
  }

  // ---- header
  ops.push({ t: 'logo', x: LEFT, y: 57, size: 36 })
  text(invoice.brand_name, 97, 76.35, 22, true)
  text(invoice.tagline, 97, 91.35, 9, false, colors.muted)
  text('INVOICE', RIGHT, 74.35, 20, true, colors.blue, 'right')
  line(TEXT_LEFT, 119.2, 538.25, 119.2, 1)

  // ---- number, date, bill to
  const metaTop = 140.04
  const billTo = wrap(invoice.bill_to, RIGHT - META[2] - 16, 9.5, false, measure)
  const metaExtra = Math.max(0, billTo.length - 1) * 12
  rect(metaTop, 26, colors.fill)
  grid(metaTop, metaTop + 54 + metaExtra, META, 26)
  ;['INVOICE NUMBER', 'DATE', 'BILL TO'].forEach((label, i) => text(label, META[i] + 8, metaTop + 15, 8, true, colors.muted))
  text(invoice.number, META[0] + 8, metaTop + 42.5, 9.5)
  text(longDate(invoice.issued_on), META[1] + 8, metaTop + 42.5, 9.5)
  billTo.forEach((part, i) => text(part, META[2] + 8, metaTop + 42.5 + i * 12, 9.5))

  // ---- service table
  text('SERVICE DETAILS', TEXT_LEFT, 224.72 + metaExtra, 8, true, colors.muted)
  let top = 237.22 + metaExtra
  let y = top
  const header = () => {
    rect(y, 34, colors.fill)
    ;['Description', 'Qty', 'Rate', 'Amount'].forEach((label, i) => text(label, i === 1 ? 308.47 : i === 2 ? 359.5 : i === 3 ? 450.2 : 59.02, y + 19.5, 9.5, true))
    y += 34
  }
  const endTable = () => grid(top, y, TABLE, 34)
  header()

  type Row = { description: string[]; details: string[]; cells: [string, string, string]; height: number }
  const rows: Row[] = invoice.items.map((item) => {
    const description = wrap(item.description, TABLE[1] - LEFT - 16, 9.5, false, measure)
    const details = wrap(item.details, TABLE[1] - LEFT - 16, 8, false, measure)
    const height = (details.length ? 48 + (details.length - 1) * 10 : 34) + Math.max(0, description.length - 1) * 12
    return { description, details, cells: [String(item.qty), pkr(item.rate), pkr(amountOf(item))], height }
  })
  if (invoice.discount > 0) rows.push({ description: ['Discount'], details: [], cells: ['', '', `– ${pkr(invoice.discount)}`], height: 34 })

  rows.forEach((row, index) => {
    if (y + row.height > BOTTOM) {
      endTable()
      newPage()
      top = y = 57
      header()
    }
    row.description.forEach((part, i) => text(part, 59.02, y + 19.5 + i * 12, 9.5))
    const detailTop = y + 33.5 + Math.max(0, row.description.length - 1) * 12
    row.details.forEach((part, i) => text(part, 59.02, detailTop + i * 10, 8, false, colors.muted))
    // Centred on the row.
    const middle = y + row.height / 2 + 2.5
    text(row.cells[0], 308.47, middle, 9.5)
    text(row.cells[1], 359.5, middle, 9.5)
    text(row.cells[2], 450.2, middle, 9.5, true)
    y += row.height
    if (index < rows.length - 1 && y + rows[index + 1].height <= BOTTOM) line(LEFT, y, RIGHT, y, 0.4)
  })
  endTable()

  // ---- what's included, and the client's part; these flow line by line
  let baseline = y
  const next = (gap: number) => {
    if (baseline + gap > BOTTOM) {
      newPage()
      baseline = 57 + 12
    } else baseline += gap
    return baseline
  }
  const bullets = invoice.includes.map((b) => b.trim()).filter(Boolean)
  if (bullets.length) {
    text('PACKAGE INCLUDES', TEXT_LEFT, next(27.84), 8, true, colors.muted)
    let gap = 19.17
    for (const bullet of bullets) {
      for (const part of wrap(`• ${bullet}`, TEXT_WIDTH, 9.5, false, measure)) {
        text(part, TEXT_LEFT, next(gap), 9.5)
        gap = 14
      }
    }
  }
  if (invoice.responsibility.trim()) {
    const label = "Client's responsibility:"
    const lead = measure(label, 8.5, true)
    const parts = wrap(invoice.responsibility, TEXT_WIDTH, 8.5, false, measure, TEXT_WIDTH - lead - measure(' ', 8.5, false))
    parts.forEach((part, i) => {
      const at = next(i ? 12 : bullets.length ? 21.51 : 27.84)
      if (!i) text(label, TEXT_LEFT, at, 8.5, true, colors.muted)
      text(i ? part : ` ${part}`, i ? TEXT_LEFT : TEXT_LEFT + lead, at, 8.5, false, colors.muted)
    })
  }

  // ---- total, payment details and footer stay together
  const payments = [
    ['Payment Method', invoice.payment_method],
    ['Account Name', invoice.account_name],
    ['Account Number', invoice.account_number],
  ]
    .filter(([, value]) => value.trim())
    .map(([name, value]) => ({ name, lines: wrap(value, RIGHT - 172.08 - 4, 9.5, false, measure) }))
  const footer = wrap(invoice.footer, TEXT_WIDTH, 8.5, false, measure)
  const paymentExtra = payments.reduce((sum, p) => sum + (p.lines.length - 1) * 12, 0)
  const paymentHeight = payments.length ? 30.68 + 25.17 + (payments.length - 1) * 24 + paymentExtra : 0
  const blockHeight = 32 + paymentHeight + 44.32 + 20.83 + Math.max(0, footer.length - 1) * 11
  let box = baseline + 26.17
  if (box + blockHeight > BOTTOM) {
    newPage()
    box = 57
  }
  rect(box, 32, colors.fill)
  line(LEFT, box, RIGHT, box, 0.7)
  line(LEFT, box + 32, RIGHT, box + 32, 0.7)
  line(LEFT, box + 32, LEFT, box, 0.7)
  line(RIGHT, box + 32, RIGHT, box, 0.7)
  text('TOTAL AMOUNT', 61.02, box + 18, 8, true, colors.muted)
  text(pkr(totalOf(invoice)), 534.25, box + 24, 14, true, colors.ink, 'right')

  let last = box + 32
  if (payments.length) {
    const heading = last + 30.68
    text('PAYMENT DETAILS', TEXT_LEFT, heading, 8, true, colors.muted)
    let at = heading + 25.17
    payments.forEach((p, i) => {
      text(p.name, 53.02, at, 8.5, true, colors.muted)
      p.lines.forEach((part, n) => text(part, 172.08, at - 1 + n * 12, 9.5))
      const below = at + (p.lines.length - 1) * 12
      last = below
      if (i < payments.length - 1) line(LEFT, below + 8.5, RIGHT, below + 8.5, 0.4)
      at = below + 24
    })
  }
  const rule = last + 44.32
  line(TEXT_LEFT, rule, 538.25, rule, 0.8)
  footer.forEach((part, i) => text(part, 297.64, rule + 20.83 + i * 11, 8.5, false, colors.muted, 'center'))

  if (pages.length > 1) pages.forEach((page, i) => page.push({ t: 'text', x: RIGHT, y: 820, text: `Page ${i + 1} of ${pages.length}`, size: 8, bold: false, color: colors.muted, align: 'right' }))
  if (invoice.status === 'void') pages.forEach((page) => page.push({ t: 'watermark', text: 'VOID' }))
  return pages
}
