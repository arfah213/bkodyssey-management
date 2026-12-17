// One schema per form. Only the fields starred in PLAN.md section 4 are required.
// Strings are trimmed and saved as null when empty.
import { z } from '../zod'
import { stages } from '../constants'

const text = z
  .string()
  .trim()
  .transform((v) => v || null)

const money = z
  .number()
  .min(0, 'Enter zero or more')
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, 'At most 2 decimals')
  .nullable()

const count = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\d{1,6}$/.test(v), 'Enter a whole number')
  .transform((v) => (v === '' ? null : Number(v)))

const date = z.iso.date().nullable()

const email = z
  .string()
  .trim()
  .refine((v) => v === '' || z.email().safeParse(v).success, 'Enter a valid email address')
  .transform((v) => v || null)

export const clientSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name'),
    business_name: text,
    phone: text,
    whatsapp_same: z.boolean(),
    whatsapp: text,
    email,
    instagram: text,
    city: text,
    notes: text,
  })
  // "Same as phone" stores nothing, so a later phone change carries over.
  .transform(({ whatsapp_same, whatsapp, ...rest }) => ({ ...rest, whatsapp: whatsapp_same ? null : whatsapp }))

export const clientNotesSchema = z.object({ notes: text })

// The fields that price the ads. Total is what payments and reports read.
const uniformAds = {
  package_id: text,
  ad_count: count,
  ad_duration_sec: count,
  ad_unit_price: money,
  total_price: money,
}

export const projectSchema = z.object({
  client_id: z.string().min(1, 'Choose a client'),
  title: text,
  stage: z.enum(stages),
  requirement: text,
  ad_types: z.array(z.string()),
  platforms: z.array(z.string()),
  ads_uniform: z.boolean(),
  ...uniformAds,
  discount: money,
  deal_locked_on: date,
  delivery_due_on: date,
  shoot_on: date,
  notes: text,
})

export const titleSchema = projectSchema.pick({ title: true })
export const requirementSchema = projectSchema.pick({ requirement: true, ad_types: true, platforms: true, package_id: true, ad_count: true, ad_duration_sec: true, ad_unit_price: true, total_price: true })
export const priceSchema = projectSchema.pick({ package_id: true, ad_count: true, ad_unit_price: true, total_price: true, discount: true })
export const scheduleSchema = z.object({ deal_locked_on: date, shoot_on: date, delivery_due_on: date, delivered_on: date })
export const productSchema = z.object({
  product_status: z.enum(['not_needed', 'awaiting', 'received', 'returned']),
  product_expected_on: date,
  product_received_on: date,
  product_returned_on: date,
})
export const refusalSchema = z.object({ refusal_reason: text })

export const scriptSchema = z.object({ body: text, sent_on: date, notes: text })

export const paymentSchema = z.object({
  amount: money.refine((v) => v != null, 'Enter an amount').transform((v) => v as number),
  paid_on: date,
  kind: z.enum(['advance', 'partial', 'final']).nullable(),
  method: z.enum(['cash', 'bank_transfer', 'jazzcash', 'easypaisa', 'cheque', 'card', 'other']).nullable(),
  reference: text,
  notes: text,
})

export const revisionSchema = z.object({ requested_on: date, details: text, done_on: date })

export const packageSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  description: text,
  ad_count: count,
  price: money,
  is_active: z.boolean(),
})

export const reportSettingsSchema = z.object({ business_name: text, report_footer: text })
