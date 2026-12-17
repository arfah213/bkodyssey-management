import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error -- a plain script shared with the sample generator
import { extractPdf } from '../../../scripts/pdf-extract.mjs'
import { fromProject, type InvoiceDefaults } from './from-project'
import { layoutInvoice, type Op } from './layout'
import { amountOf, canPrint, invoiceFileName, longDate, pkr, totalOf, type InvoiceDoc } from './model'
import { buildInvoicePdf } from './pdf'
import { matchInvoice, REFERENCE_INCLUDES, REFERENCE_RESPONSIBILITY } from './samples'

const logo = `data:image/png;base64,${readFileSync('src/assets/report-logo.png').toString('base64')}`
const settings: InvoiceDefaults = {
  invoice_brand_name: 'BK ODYSSEY',
  invoice_tagline: 'Digital Marketing & Video Production',
  invoice_includes: REFERENCE_INCLUDES,
  invoice_responsibility: REFERENCE_RESPONSIBILITY,
  invoice_payment_method: 'Easypaisa',
  invoice_account_name: 'Test Account',
  invoice_account_number: '03000000000',
  invoice_footer: 'Thank you for choosing BK Odyssey.',
}

describe('filling from a project', () => {
  const client = { name: 'Sana Malik', business_name: 'Malik Textiles' }
  const fill = (project: object, extra: Partial<Parameters<typeof fromProject>[0]> = {}) =>
    fromProject({ project: { ads_uniform: true, ad_count: 10, ad_unit_price: 5000, total_price: 50000, discount: 0, ...project }, ads: [], packageName: 'Growth', client, settings, today: '2026-12-16', ...extra })

  it('uses the price per ad of a uniform project', () => {
    const made = fill({})
    expect(made.items).toEqual([{ description: 'Growth', details: 'Complete production of 10 videos', qty: 10, rate: 5000 }])
    expect([made.bill_to, made.issued_on, made.discount, made.payment_method]).toEqual(['Malik Textiles', '2026-12-16', 0, 'Easypaisa'])
  })
  it('divides the total when there is no price per ad', () => expect(fill({ ad_unit_price: null }).items[0]).toMatchObject({ qty: 10, rate: 5000 }))
  it('writes one line when dividing would not add back up', () => {
    expect(fill({ ad_unit_price: null, ad_count: 3, total_price: 100 }).items).toEqual([{ description: 'Growth', details: '3 videos', qty: 1, rate: 100 }])
  })
  it('writes one line per ad when each has its own price', () => {
    const ads = [
      { title: 'Eid reel', ad_type: 'Reel', duration_sec: 30, price: 20000 },
      { title: null, ad_type: null, duration_sec: null, price: null },
    ]
    expect(fill({ ads_uniform: false }, { ads }).items).toEqual([
      { description: 'Eid reel', details: 'Reel · 30 sec', qty: 1, rate: 20000 },
      { description: 'Ad 2', details: '', qty: 1, rate: 0 },
    ])
  })
  it('carries the discount', () => expect(totalOf(fill({ discount: 2000 }))).toBe(48000))
  it('names the package when none is linked, and the client when there is no business', () => {
    const made = fill({}, { packageName: null, client: { name: 'Ali', business_name: ' ' } })
    expect([made.items[0].description, made.bill_to]).toEqual(['Professional Video Production Package', 'Ali'])
  })
})

describe('money, dates and names', () => {
  it('writes PKR with paisa only when there are some', () => {
    expect([pkr(50000), pkr(1500.5), pkr(0), pkr(1234567)]).toEqual(['PKR 50,000', 'PKR 1,500.50', 'PKR 0', 'PKR 1,234,567'])
  })
  it('spells the date', () => expect(longDate('2026-12-16')).toBe('16 December 2026'))
  it('adds without drifting', () => expect(amountOf({ qty: 3, rate: 0.1 })).toBe(0.3))
  it('names the file as the owner does', () => {
    expect(invoiceFileName(matchInvoice())).toBe('BK_Odyssey_Invoice_10_Videos_50000_20261216.pdf')
  })
  it('knows what Helvetica can print', () => expect([canPrint('Ali’s – “Reel” • €'), canPrint('عائشہ')]).toEqual([true, false]))
})

const measure = (text: string, size: number) => text.length * size * 0.5
const texts = (page: Op[]) => page.flatMap((o) => (o.t === 'text' ? [o] : []))
const find = (page: Op[], value: string) => texts(page).find((o) => o.text === value)

describe('layout', () => {
  const base = matchInvoice()
  const boxTop = (invoice: InvoiceDoc) => find(layoutInvoice(invoice, measure).at(-1)!, 'TOTAL AMOUNT')!.y
  const item = { description: 'Reel', details: 'Reel · 30 sec', qty: 1, rate: 100 }

  it('moves what follows down with each extra row, discount and bullet', () => {
    const start = boxTop(base)
    expect(boxTop({ ...base, items: [...base.items, item] }) - start).toBeCloseTo(48)
    expect(boxTop({ ...base, items: [...base.items, { ...item, details: '' }] }) - start).toBeCloseTo(34)
    expect(boxTop({ ...base, discount: 100 }) - start).toBeCloseTo(34)
    expect(boxTop({ ...base, includes: [...base.includes, 'One more'] }) - start).toBeCloseTo(14)
  })
  it('keeps the total, payment details and footer together on the next page', () => {
    const pages = layoutInvoice({ ...base, items: Array(8).fill(item) }, measure)
    expect(pages).toHaveLength(2)
    for (const value of ['TOTAL AMOUNT', 'PAYMENT DETAILS', 'Thank you for choosing BK Odyssey.']) {
      expect(find(pages[0], value)).toBeUndefined()
      expect(find(pages[1], value)).toBeDefined()
    }
    expect(find(pages[0], 'Page 1 of 2')!.y).toBe(820)
    expect(find(pages[1], 'Page 2 of 2')).toBeDefined()
  })
  it('splits a very long table and repeats its header', () => {
    const pages = layoutInvoice({ ...base, items: Array(30).fill(item) }, measure)
    expect(pages.length).toBeGreaterThan(1)
    expect(find(pages[1], 'Description')).toBeDefined()
    for (const page of pages) for (const t of texts(page)) expect(t.y).toBeLessThanOrEqual(820)
  })
  it('has no page number on one page', () => expect(texts(layoutInvoice(base, measure)[0]).some((t) => t.text.startsWith('Page '))).toBe(false))
  it('leaves out empty payment rows, and the whole block when all are empty', () => {
    const one = layoutInvoice({ ...base, account_name: '', account_number: ' ' }, measure)[0]
    expect([Boolean(find(one, 'Payment Method')), Boolean(find(one, 'Account Name')), Boolean(find(one, 'Account Number'))]).toEqual([true, false, false])
    const none = layoutInvoice({ ...base, payment_method: '', account_name: '', account_number: '' }, measure)[0]
    expect(find(none, 'PAYMENT DETAILS')).toBeUndefined()
  })
  it('marks a void invoice and nothing else', () => {
    expect(layoutInvoice({ ...base, status: 'void' }, measure)[0].some((o) => o.t === 'watermark')).toBe(true)
    expect(layoutInvoice(base, measure)[0].some((o) => o.t === 'watermark')).toBe(false)
  })
})

type Run = { text: string; font: string; size: number; color: string; x: number; y: number }
type Shape = { type: string; x: number; y: number; w?: number; h?: number; x2?: number; y2?: number; fill?: string; stroke?: string; width?: number }

describe('the PDF against the owner’s reference', () => {
  it('matches every text run and rule within 1 pt, except the name moved for the logo', async () => {
    const [reference] = await extractPdf(readFileSync('docs/reference/invoice-reference.pdf'))
    const pages = await extractPdf(buildInvoicePdf(matchInvoice(), logo))
    expect(pages).toHaveLength(1)
    const mine = pages[0]
    const moved = ['BK ODYSSEY', 'Digital Marketing & Video Production']
    // The owner's payment values are not repeated anywhere: ours are made up.
    const payment = (run: Run) => Math.abs(run.x - 172.08) < 1
    const near = (a = 0, b = 0) => Math.abs(a - b) <= 1
    for (const expected of reference.texts as Run[]) {
      const found = (mine.texts as Run[]).find((t) => (payment(expected) ? payment(t) && near(t.y, expected.y) : t.text === expected.text && near(t.y, expected.y)))
      expect(found, `text at ${expected.x}, ${expected.y}`).toBeDefined()
      expect([found!.font, found!.size, found!.color]).toEqual([expected.font, expected.size, expected.color])
      if (moved.includes(expected.text)) expect(found!.x).toBeCloseTo(97, 0)
      else expect(near(found!.x, expected.x), `x of ${payment(expected) ? 'a payment value' : expected.text}: ${found!.x} against ${expected.x}`).toBe(true)
    }
    expect(mine.texts).toHaveLength(reference.texts.length)
    const shapes = mine.shapes as Shape[]
    for (const expected of reference.shapes as Shape[]) {
      const found = shapes.find(
        (s) =>
          s.type === expected.type && near(s.x, expected.x) && near(s.y, expected.y) &&
          (s.type === 'rect' ? near(s.w, expected.w) && near(s.h, expected.h) : near(s.x2, expected.x2) && near(s.y2, expected.y2)),
      )
      expect(found, JSON.stringify(expected)).toBeDefined()
      expect([found!.fill, found!.stroke, found!.width]).toEqual([expected.fill, expected.stroke, expected.width])
    }
    expect(shapes).toHaveLength(reference.shapes.length)
  })
})
