// What an invoice holds, and the few rules the form, preview and PDF share.

export type InvoiceItem = { description: string; details: string; qty: number; rate: number }

export type InvoiceDoc = {
  number: string
  issued_on: string
  status: 'issued' | 'void'
  bill_to: string
  brand_name: string
  tagline: string
  items: InvoiceItem[]
  discount: number
  includes: string[]
  responsibility: string
  payment_method: string
  account_name: string
  account_number: string
  footer: string
}

/** Added in paisa, so long columns don't drift. */
const cents = (n: number) => Math.round(n * 100)
export const amountOf = (item: Pick<InvoiceItem, 'qty' | 'rate'>) => cents((cents(item.qty) / 100) * (cents(item.rate) / 100)) / 100
export const subtotalOf = (items: InvoiceItem[]) => items.reduce((sum, item) => sum + cents(amountOf(item)), 0) / 100
export const totalOf = (invoice: Pick<InvoiceDoc, 'items' | 'discount'>) => (cents(subtotalOf(invoice.items)) - cents(invoice.discount)) / 100

/** "PKR 50,000": decimals only where there are paisa. */
export function pkr(amount: number) {
  const whole = cents(amount) % 100 === 0
  return `PKR ${amount.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`
}

/** "16 December 2026" */
export function longDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d))
}

/** BK_Odyssey_Invoice_10_Videos_50000_20261216.pdf, as the owner names them. */
export function invoiceFileName(invoice: Pick<InvoiceDoc, 'items' | 'discount' | 'issued_on'>) {
  const videos = invoice.items.reduce((sum, item) => sum + cents(item.qty), 0) / 100
  const total = totalOf(invoice)
  return `BK_Odyssey_Invoice_${videos}_Videos_${cents(total) % 100 === 0 ? total : total.toFixed(2)}_${invoice.issued_on.replaceAll('-', '')}.pdf`
}

// Helvetica, as the reference uses, only has the Western European characters.
const WIN_ANSI = /^[\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n\r\t]*$/
export const canPrint = (text: string) => WIN_ANSI.test(text.replaceAll('−', '–'))
/** What the PDF writes: anything it has no letter for becomes "?". */
export const printable = (text: string) => Array.from(text.replaceAll('−', '–').replace(/[\r\t]/g, ' '), (c) => (WIN_ANSI.test(c) ? c : '?')).join('')
