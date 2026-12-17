import { describe, expect, it } from 'vitest'
import { uniformSummary, formatAmountInput, formatDate, formatPhoneInput, formatRs, fromISODate, initials, normalizePhone, toISODate, whatsappLink } from './format'

describe('formatRs', () => {
  it('groups thousands', () => expect(formatRs(125000)).toBe('Rs 125,000'))
  it('shows non-zero decimals', () => {
    expect(formatRs(125000.5)).toBe('Rs 125,000.50')
    expect(formatRs(99.05)).toBe('Rs 99.05')
  })
  it('hides zero decimals', () => expect(formatRs(10.0)).toBe('Rs 10'))
  it('handles zero, negative and empty', () => {
    expect(formatRs(0)).toBe('Rs 0')
    expect(formatRs(-1500)).toBe('-Rs 1,500')
    expect(formatRs(null)).toBe('')
  })
})

describe('normalizePhone', () => {
  it.each(['0319 1234567', '+92 319 1234567', '0092 319 1234567', '923191234567', '3191234567', '0319-123-4567', '+92 0319 1234567'])(
    '%s -> 923191234567', (input) => expect(normalizePhone(input)).toBe('923191234567'),
  )
  it('leaves other countries alone', () => expect(normalizePhone('+44 20 7946 0958')).toBe('442079460958'))
  it('returns empty for empty input', () => {
    expect(normalizePhone('')).toBe('')
    expect(whatsappLink('n/a')).toBe('')
  })
  it('builds the wa.me link', () => expect(whatsappLink('0319 1234567')).toBe('https://wa.me/923191234567'))
})

describe('input formatting', () => {
  it('formats a Pakistan mobile while typing', () => {
    expect(formatPhoneInput('03191234567')).toBe('0319 1234567')
    expect(formatPhoneInput('+923191234567')).toBe('+92 319 1234567')
  })
  it('formats amounts while typing', () => {
    expect(formatAmountInput('125000')).toEqual({ text: '125,000', value: 125000 })
    expect(formatAmountInput('1,250.5')).toEqual({ text: '1,250.5', value: 1250.5 })
    expect(formatAmountInput('12.')).toEqual({ text: '12.', value: 12 })
    expect(formatAmountInput('')).toEqual({ text: '', value: null })
  })
})

describe('dates and names', () => {
  it('shows 17 Dec 2026', () => expect(formatDate('2026-12-17')).toBe('17 Dec 2026'))
  it('round-trips without a timezone shift', () => expect(toISODate(fromISODate('2026-01-01'))).toBe('2026-01-01'))
  it('makes initials', () => expect(initials('  ayesha noor khan ')).toBe('AK'))
})

describe('uniformSummary', () => {
  it('shows what is known', () => {
    expect(uniformSummary({ ad_count: 5, ad_duration_sec: 30, ad_unit_price: 18400, total_price: 92000 })).toBe('5 ads · 30 sec each · Rs 18,400 each · Rs 92,000 total')
    expect(uniformSummary({ ad_count: 1, ad_duration_sec: null, ad_unit_price: null, total_price: 500 })).toBe('1 ad · Rs 500 total')
    expect(uniformSummary({ ad_count: 3, ad_duration_sec: 90, ad_unit_price: null, total_price: null })).toBe('3 ads · 1 min 30 sec each')
  })
})
