/** Mirrors the `clients.phone_search` column: digits without +92 or a leading 0. */
export function phoneSearchKey(input: string | null | undefined): string {
  const raw = (input ?? '').trim()
  let digits = raw.replace(/\D/g, '')
  if (/^\+\s*92/.test(raw)) digits = digits.slice(2)
  else if (digits.startsWith('0092')) digits = digits.slice(4)
  else if (/^92\d{10}$/.test(digits)) digits = digits.slice(2)
  return digits.replace(/^0/, '')
}

/** Only text made of digits and phone punctuation is matched against phone numbers. */
export const looksLikePhone = (query: string) => /^[\d\s()+.-]+$/.test(query.trim())

// Inside a quoted PostgREST value; % and _ are literal, and * (PostgREST's wildcard) is dropped.
const pattern = (value: string) => {
  const like = value.replace(/\*/g, '').replace(/[\\%_]/g, '\\$&')
  return `"*${like.replace(/[\\"]/g, '\\$&')}*"`
}

/** The argument for `.or()`, or null when there is nothing to search for. */
export function clientSearchFilter(query: string): string | null {
  const text = query.trim()
  if (!text) return null
  const filters = [`name.ilike.${pattern(text)}`, `business_name.ilike.${pattern(text)}`]
  const digits = looksLikePhone(text) ? phoneSearchKey(text) : ''
  if (digits) filters.push(`phone_search.ilike.${pattern(digits)}`)
  return filters.join(',')
}
