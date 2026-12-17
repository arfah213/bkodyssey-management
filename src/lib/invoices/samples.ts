// Invented invoices for the tests and the sample files. The payment details are made up.
import type { InvoiceDoc } from './model'

export const REFERENCE_INCLUDES = [
  'Script development and scripting support',
  'Model arrangement',
  'Professional video shoot / production',
  'Video editing and post-production',
]
export const REFERENCE_RESPONSIBILITY =
  'The client will provide the required business/product information and cooperate with script development by sharing relevant details and feedback. BK Odyssey will manage the remaining production process.'

/** The reference invoice's content, with made-up payment details. */
export const matchInvoice = (): InvoiceDoc => ({
  number: 'BKO-161226-01',
  issued_on: '2026-12-16',
  status: 'issued',
  bill_to: 'Client',
  brand_name: 'BK ODYSSEY',
  tagline: 'Digital Marketing & Video Production',
  items: [{ description: 'Professional Video Production Package', details: 'Complete production of 10 videos', qty: 10, rate: 5000 }],
  discount: 0,
  includes: REFERENCE_INCLUDES,
  responsibility: REFERENCE_RESPONSIBILITY,
  payment_method: 'Easypaisa',
  account_name: 'Test Account',
  account_number: '03000000000',
  footer: 'Thank you for choosing BK Odyssey.',
})

export const sampleInvoices = (): Array<[string, InvoiceDoc]> => {
  const base = matchInvoice()
  const ad = (n: number, description: string, rate: number) => ({ description, details: n % 2 ? 'Reel · 30 sec' : 'Story · 15 sec', qty: 1, rate })
  const names = ['Eid offer reel', 'Product close-up', 'Behind the counter', 'Customer story', 'New arrivals', 'Opening hours']
  return [
    ['invoice-reference-match', base],
    ['invoice-itemized-discount', { ...base, number: 'BKO-171226-K7QM', issued_on: '2026-12-17', bill_to: 'Malik Textiles', items: names.map((name, i) => ad(i + 1, name, 12000 - i * 500)), discount: 2500 }],
    [
      'invoice-two-pages',
      { ...base, number: 'BKO-171226-4HNP', issued_on: '2026-12-17', bill_to: 'The Northern Frontier Trading and Production Company', items: Array.from({ length: 14 }, (_, i) => ad(i + 1, `${names[i % 6]} ${i + 1}`, 8000)) },
    ],
    ['invoice-void', { ...base, number: 'BKO-171226-V9XB', issued_on: '2026-12-17', bill_to: 'Khan Foods', status: 'void' }],
  ]
}
