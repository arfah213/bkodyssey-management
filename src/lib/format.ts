import { format, parse } from 'date-fns'

const rupees = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })
const rupeesWithPaisa = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** `125000` -> `Rs 125,000`. Decimals appear only when they are not zero. */
export function formatRs(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return ''
  const rounded = Math.round(amount * 100) / 100
  const abs = Math.abs(rounded)
  const body = (Number.isInteger(abs) ? rupees : rupeesWithPaisa).format(abs)
  return `${rounded < 0 ? '-' : ''}Rs ${body}`
}

/** Digits in international form, Pakistan by default: `0319 1234567` -> `923191234567`. */
export function normalizePhone(input: string | null | undefined): string {
  const raw = (input ?? '').trim()
  let digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  const international = raw.startsWith('+') || digits.startsWith('00')
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (!international) {
    if (digits.startsWith('0')) digits = `92${digits.slice(1)}`
    else if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`
  }
  // "+92 0319..." carries a trunk zero that wa.me does not accept.
  return digits.replace(/^920/, '92')
}

export const telLink = (phone: string) => (normalizePhone(phone) ? `tel:+${normalizePhone(phone)}` : '')
export const whatsappLink = (phone: string) => (normalizePhone(phone) ? `https://wa.me/${normalizePhone(phone)}` : '')

/** Display form while typing: `03191234567` -> `0319 1234567`. */
export function formatPhoneInput(input: string): string {
  const plus = input.trimStart().startsWith('+')
  const digits = input.replace(/\D/g, '').slice(0, 15)
  if (plus) {
    const m = digits.match(/^92(\d{0,3})(\d*)$/)
    return m ? ['+92', m[1], m[2]].filter(Boolean).join(' ') : `+${digits}`
  }
  if (digits.startsWith('0') && digits.length > 4 && digits.length <= 11) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  return digits
}

/** Thousand separators while typing. Returns the text to show and the numeric value. */
export function formatAmountInput(input: string): { text: string; value: number | null } {
  const cleaned = input.replace(/[^\d.]/g, '')
  const [whole = '', ...rest] = cleaned.split('.')
  const hasPoint = cleaned.includes('.')
  const decimals = rest.join('').slice(0, 2)
  const integer = whole.replace(/^0+(?=\d)/, '').slice(0, 10)
  if (!integer && !hasPoint) return { text: '', value: null }
  const grouped = (integer || '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return {
    text: hasPoint ? `${grouped}.${decimals}` : grouped,
    value: Number(`${integer || '0'}.${decimals || '0'}`),
  }
}

// Database `date` columns travel as yyyy-MM-dd and are read as local calendar days.
export const toISODate = (date: Date) => format(date, 'yyyy-MM-dd')
export const fromISODate = (iso: string) => parse(iso, 'yyyy-MM-dd', new Date())
export const formatDate = (iso: string | null | undefined) => (iso ? format(fromISODate(iso), 'd MMM yyyy') : '')

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function initials(name: string): string {
  const letters = (text: string) => text.split(/\s+/).flatMap((word) => word.match(/\p{L}/u) ?? [])
  // A note in brackets, such as "(demo)", is not part of the name.
  let found = letters(name.replace(/\([^)]*\)|\[[^\]]*\]/g, ' '))
  if (!found.length) found = letters(name.replace(/[()[\]]/g, ' '))
  const first = found[0] ?? ''
  // Joined scripts such as Urdu would run two initials together.
  if (/\p{Script=Arabic}/u.test(first)) return first
  return (first + (found.length > 1 ? found[found.length - 1] : '')).toUpperCase()
}

/** Where a long file name may wrap: after "_" or "-", never inside the last part and its extension. */
export const fileNameParts = (name: string): string[] => name.match(/[^_-]*[_-]|[^_-]+$/g) ?? [name]

/** `1 project`, `2 projects`. */
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/** `30 sec`, `1 min`, `1 min 30 sec`; a dash when empty. */
export function formatDuration(seconds: number | null | undefined): string {
  if (seconds == null) return '—'
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  if (!minutes) return `${rest} sec`
  return rest ? `${minutes} min ${rest} sec` : `${minutes} min`
}

/** Reads old free-text durations the same way migration 6 does. */
export function parseDuration(text: string): number | null {
  const d = text.trim().toLowerCase()
  let m = d.match(/^(\d{1,5})\s*(s|sec|secs|second|seconds)?$/)
  if (m) return Number(m[1])
  m = d.match(/^(\d{1,3})\s*(m|min|mins|minute|minutes)$/)
  if (m) return Number(m[1]) * 60
  m = d.match(/^(\d{1,3}):([0-5]\d)$/) ?? d.match(/^(\d{1,3})\s*(?:m|min|mins)\s*(\d{1,2})\s*(?:s|sec|secs)?$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

export function uniformSummary(ads: { ad_count: number | null; ad_duration_sec: number | null; ad_unit_price: number | null; total_price: number | null }): string {
  return [
    ads.ad_count != null && plural(ads.ad_count, 'ad'),
    ads.ad_duration_sec != null && `${formatDuration(ads.ad_duration_sec)} each`,
    ads.ad_unit_price != null && `${formatRs(ads.ad_unit_price)} each`,
    ads.total_price != null && `${formatRs(ads.total_price)} total`,
  ]
    .filter(Boolean)
    .join(' · ')
}
