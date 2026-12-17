// Per-ad maths. The database does the same split in set_ads_mode (migration 6); this
// copy serves the New project page, where nothing is saved yet.
import type { Database } from './database.types'

export type AdRow = Database['public']['Tables']['project_ads']['Row']

export type AdDraft = {
  /** Stable key for the list; `id` exists only once saved. */
  key: string
  id?: string
  title: string
  ad_type: string
  platform: string
  /** Seconds, as typed. */
  duration: string
  price: number | null
  delivered_on: string | null
  notes: string | null
}

const cents = (value: number) => Math.round(value * 100)

export const uniformTotal = (count: number | null, unit: number | null): number | null =>
  count == null || unit == null ? null : (cents(unit) * count) / 100

/** Equal shares to 2 decimals; the last one takes the difference, so the sum is unchanged. */
export function splitTotal(total: number | null, parts: number): Array<number | null> {
  if (total == null) return Array(parts).fill(null)
  const share = Math.round(cents(total) / parts)
  return Array.from({ length: parts }, (_, i) => (i === parts - 1 ? cents(total) - share * (parts - 1) : share) / 100)
}

let serial = 0
export const newDraft = (values: Partial<AdDraft> = {}): AdDraft => ({
  key: `new-${++serial}`,
  title: '',
  ad_type: '',
  platform: '',
  duration: '',
  price: null,
  delivered_on: null,
  notes: null,
  ...values,
})

type Uniform = { ad_count: number | null; total_price: number | null; ad_unit_price: number | null; duration: string; ad_type: string }

/** Switching off "same for every ad": one row per ad, from the current values. */
export function draftsFromUniform({ ad_count, total_price, ad_unit_price, duration, ad_type }: Uniform): AdDraft[] {
  const count = Math.max(ad_count ?? 1, 1)
  const useUnit = ad_unit_price != null && (total_price == null || cents(ad_unit_price) * count === cents(total_price))
  const prices = useUnit ? Array<number>(count).fill(ad_unit_price) : splitTotal(total_price, count)
  return prices.map((price, i) => newDraft({ title: `Ad ${i + 1}`, ad_type, duration, price }))
}

export function draftTotals(drafts: AdDraft[]) {
  const priced = drafts.filter((d) => d.price != null)
  return {
    count: drafts.length,
    delivered: drafts.filter((d) => d.delivered_on).length,
    total: priced.length ? priced.reduce((sum, d) => sum + cents(d.price!), 0) / 100 : null,
  }
}

const common = <T>(values: T[]): T | null => (values.length && values.every((v) => v === values[0]) ? values[0] : null)

/** Whether turning "same for every ad" on would lose anything worth confirming. */
export const adsDiffer = (ads: Array<{ duration: string | number | null; price: number | null }>) =>
  new Set(ads.map((a) => String(a.duration ?? ''))).size > 1 || new Set(ads.map((a) => a.price)).size > 1

/** The uniform values that survive: the total and count always, the rest only if every ad agrees. */
export function collapseDrafts(drafts: AdDraft[]) {
  const { count, total } = draftTotals(drafts)
  return { ad_count: count, total_price: total, ad_unit_price: common(drafts.map((d) => d.price)), duration: common(drafts.map((d) => d.duration)) ?? '' }
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export const draftFromRow = (row: AdRow): AdDraft => ({
  key: row.id,
  id: row.id,
  title: row.title ?? '',
  ad_type: row.ad_type ?? '',
  platform: row.platform ?? '',
  duration: row.duration_sec == null ? '' : String(row.duration_sec),
  price: row.price,
  delivered_on: row.delivered_on,
  notes: row.notes,
})

/** The columns saved for a draft, in its place in the list. */
export const draftColumns = (draft: AdDraft, position: number) => ({
  position,
  title: draft.title.trim() || null,
  ad_type: draft.ad_type || null,
  platform: draft.platform || null,
  duration_sec: /^\d{1,6}$/.test(draft.duration.trim()) ? Number(draft.duration) : null,
  price: draft.price,
  delivered_on: draft.delivered_on,
  notes: draft.notes,
})
