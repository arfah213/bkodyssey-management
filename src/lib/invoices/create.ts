// Loads jsPDF and the logo only when an invoice file is asked for.
import { invoiceFileName, type InvoiceDoc } from './model'

export async function createInvoiceFile(invoice: InvoiceDoc): Promise<File> {
  const [{ buildInvoicePdf }, logo] = await Promise.all([
    import('./pdf'),
    import('../../assets/report-logo.png?url').then(async (m) => {
      const response = await fetch(m.default)
      if (!response.ok) throw new Error('Could not load the logo')
      return new Uint8Array(await response.arrayBuffer())
    }),
  ])
  const data = `data:image/png;base64,${btoa(String.fromCharCode(...logo))}`
  return new File([buildInvoicePdf(invoice, data)], invoiceFileName(invoice), { type: 'application/pdf' })
}
