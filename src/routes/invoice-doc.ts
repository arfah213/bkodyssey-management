import type { InvoiceDoc } from '../lib/invoices/model'
import type { Database } from '../lib/database.types'
import type { Invoice } from '../lib/queries/invoices'

type Item = Database['public']['Tables']['invoice_items']['Row']

/** A saved invoice and its rows, as the preview and PDF draw it. */
export const toInvoiceDoc = (invoice: Invoice, items: Item[]): InvoiceDoc => ({
  number: invoice.number,
  issued_on: invoice.issued_on,
  status: invoice.status,
  bill_to: invoice.bill_to,
  brand_name: invoice.brand_name ?? '',
  tagline: invoice.tagline ?? '',
  items: items.map((i) => ({ description: i.description ?? '', details: i.details ?? '', qty: Number(i.qty), rate: Number(i.rate) })),
  discount: Number(invoice.discount),
  includes: invoice.includes ?? [],
  responsibility: invoice.responsibility ?? '',
  payment_method: invoice.payment_method ?? '',
  account_name: invoice.account_name ?? '',
  account_number: invoice.account_number ?? '',
  footer: invoice.footer ?? '',
})
