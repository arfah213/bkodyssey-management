// Fills a new invoice from a project (BUILDER-STAGE-6 Part 2). Every field stays editable.
import { formatDuration } from '../format'
import { amountOf, type InvoiceDoc, type InvoiceItem } from './model'

export const DEFAULT_PACKAGE = 'Professional Video Production Package'

export type InvoiceDefaults = {
  invoice_brand_name: string | null
  invoice_tagline: string | null
  invoice_includes: string[] | null
  invoice_responsibility: string | null
  invoice_payment_method: string | null
  invoice_account_name: string | null
  invoice_account_number: string | null
  invoice_footer: string | null
}

export type SourceProject = {
  ads_uniform: boolean | null
  ad_count: number | null
  ad_unit_price: number | null
  total_price: number | null
  discount: number | null
}
export type SourceAd = { title: string | null; ad_type: string | null; duration_sec: number | null; price: number | null }

export function blankInvoice(settings: InvoiceDefaults, today: string): InvoiceDoc {
  return {
    number: '',
    issued_on: today,
    status: 'issued',
    bill_to: '',
    brand_name: settings.invoice_brand_name ?? '',
    tagline: settings.invoice_tagline ?? '',
    items: [{ description: '', details: '', qty: 1, rate: 0 }],
    discount: 0,
    includes: settings.invoice_includes ?? [],
    responsibility: settings.invoice_responsibility ?? '',
    payment_method: settings.invoice_payment_method ?? '',
    account_name: settings.invoice_account_name ?? '',
    account_number: settings.invoice_account_number ?? '',
    footer: settings.invoice_footer ?? '',
  }
}

const videos = (n: number) => `${n} video${n === 1 ? '' : 's'}`

/** One row for a uniform project; one per ad when each ad has its own price. */
function items(project: SourceProject, ads: SourceAd[], packageName: string | null): InvoiceItem[] {
  if (project.ads_uniform === false && ads.length) {
    return ads.map((ad, i) => ({
      description: ad.title || `Ad ${i + 1}`,
      details: [ad.ad_type, ad.duration_sec ? formatDuration(ad.duration_sec) : ''].filter(Boolean).join(' · '),
      qty: 1,
      rate: ad.price ?? 0,
    }))
  }
  const description = packageName || DEFAULT_PACKAGE
  const count = project.ad_count ?? 0
  const total = project.total_price
  if (count > 0) {
    const rate = project.ad_unit_price ?? Math.round(((total ?? 0) / count) * 100) / 100
    // A rate that can't multiply back to the agreed total would put a wrong figure on the invoice.
    if (total == null || amountOf({ qty: count, rate }) === total) return [{ description, details: `Complete production of ${videos(count)}`, qty: count, rate }]
    return [{ description, details: videos(count), qty: 1, rate: total }]
  }
  return [{ description, details: '', qty: 1, rate: total ?? 0 }]
}

export function fromProject(input: {
  project: SourceProject
  ads: SourceAd[]
  packageName: string | null
  client: { name: string | null; business_name: string | null }
  settings: InvoiceDefaults
  today: string
}): InvoiceDoc {
  const { project, ads, packageName, client, settings, today } = input
  return {
    ...blankInvoice(settings, today),
    bill_to: client.business_name?.trim() || client.name || '',
    items: items(project, ads, packageName),
    discount: project.discount ?? 0,
  }
}

/** The agreed price after discount, for the note when the invoice's total differs. */
export const projectTotal = (project: SourceProject) => (project.total_price == null ? null : Math.round((project.total_price - (project.discount ?? 0)) * 100) / 100)
