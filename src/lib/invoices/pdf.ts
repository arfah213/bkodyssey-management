// The invoice as a PDF, in jsPDF's built-in Helvetica like the reference. Imported only
// when one is created.
import { jsPDF } from 'jspdf'
import { colors, layoutInvoice, PAGE, type Measure } from './layout'
import { invoiceFileName, type InvoiceDoc } from './model'

/** jsPDF rounds drawing colours to two places, which shifts them; write them in full. */
const operands = (hex: string) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(6)).join(' ')

export function buildInvoicePdf(invoice: InvoiceDoc, logo: string): ArrayBuffer {
  const doc = new jsPDF({ unit: 'pt', format: [PAGE.width, PAGE.height], compress: true })
  doc.setProperties({ title: invoiceFileName(invoice).replace(/\.pdf$/, '') })
  const font = (size: number, bold: boolean) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(size)
  }
  // Not in the type declarations.
  const raw = (operator: string) => (doc.internal as unknown as { write: (s: string) => void }).write(operator)
  const measure: Measure = (text, size, bold) => {
    font(size, bold)
    return doc.getTextWidth(text)
  }

  layoutInvoice(invoice, measure).forEach((page, index) => {
    if (index) doc.addPage()
    for (const op of page) {
      if (op.t === 'text') {
        font(op.size, op.bold)
        doc.setTextColor(op.color)
        doc.text(op.text, op.x, op.y, { align: op.align })
      } else if (op.t === 'rect') {
        raw(`${operands(op.fill)} rg`)
        doc.rect(op.x, op.y, op.w, op.h, 'F')
      } else if (op.t === 'line') {
        raw(`${operands(colors.line)} RG`)
        doc.setLineWidth(op.width)
        doc.line(op.x1, op.y1, op.x2, op.y2)
      } else if (op.t === 'logo') {
        doc.addImage(logo, 'PNG', op.x, op.y, op.size, op.size)
      } else {
        doc.saveGraphicsState()
        doc.setGState(doc.GState({ opacity: 0.1 }))
        font(150, true)
        doc.setTextColor(colors.ink)
        doc.text(op.text, PAGE.width / 2 - 130, PAGE.height / 2 + 90, { angle: 35 })
        doc.restoreGraphicsState()
      }
    }
  })
  return doc.output('arraybuffer')
}
