import { describe, expect, it } from 'vitest'
import { adsDiffer, collapseDrafts, draftColumns, draftsFromUniform, draftTotals, moveItem, newDraft, splitTotal, uniformTotal } from './ads'
import { formatDuration, parseDuration } from './format'
import { overlayKind } from './layout'
import { overwritesEdits, packageFill } from './project-rules'

describe('duration', () => {
  it.each([[30, '30 sec'], [60, '1 min'], [90, '1 min 30 sec'], [125, '2 min 5 sec'], [0, '0 sec'], [null, '—']])('shows %s as %s', (seconds, text) =>
    expect(formatDuration(seconds)).toBe(text),
  )
  it.each([['30', 30], ['30s', 30], ['30 sec', 30], ['1m', 60], ['1 min', 60], ['1:30', 90], ['1 min 30 sec', 90], [' 45 Seconds ', 45], ['half a minute', null], ['', null]])(
    'reads "%s" as %s', (text, seconds) => expect(parseDuration(text)).toBe(seconds),
  )
})

describe('uniform total', () => {
  it('is count times price per ad', () => {
    expect(uniformTotal(5, 1000)).toBe(5000)
    expect(uniformTotal(3, 33.33)).toBe(99.99)
  })
  it('is unknown until both are filled', () => {
    expect(uniformTotal(null, 1000)).toBeNull()
    expect(uniformTotal(5, null)).toBeNull()
  })
})

describe('splitting a total', () => {
  it.each([[100, 3], [95000, 7], [0.05, 3], [1, 6], [999.99, 4]])('%s over %s ads keeps the sum', (total, parts) => {
    const shares = splitTotal(total, parts) as number[]
    expect(shares).toHaveLength(parts)
    expect(shares.reduce((sum, s) => sum + Math.round(s * 100), 0)).toBe(Math.round(total * 100))
  })
  it('puts the difference on the last ad', () => expect(splitTotal(100, 3)).toEqual([33.33, 33.33, 33.34]))
  it('leaves prices empty without a total', () => expect(splitTotal(null, 2)).toEqual([null, null]))
})

describe('switching modes', () => {
  const uniform = { ad_count: 3, total_price: 100, ad_unit_price: null, duration: '30', ad_type: 'Reel' }
  it('creates a row per ad from the current values', () => {
    const drafts = draftsFromUniform(uniform)
    expect(drafts.map((d) => [d.title, d.price, d.duration, d.ad_type])).toEqual([['Ad 1', 33.33, '30', 'Reel'], ['Ad 2', 33.33, '30', 'Reel'], ['Ad 3', 33.34, '30', 'Reel']])
    expect(draftTotals(drafts).total).toBe(100)
  })
  it('uses the price per ad only when it adds up', () => {
    expect(draftsFromUniform({ ...uniform, total_price: 90, ad_unit_price: 30 }).map((d) => d.price)).toEqual([30, 30, 30])
    expect(draftsFromUniform({ ...uniform, ad_unit_price: 50 }).map((d) => d.price)).toEqual([33.33, 33.33, 33.34])
  })
  it('creates at least one row', () => expect(draftsFromUniform({ ...uniform, ad_count: null })).toHaveLength(1))
  it('notices when rows differ, and keeps only shared values', () => {
    const rows = [newDraft({ price: 10, duration: '30' }), newDraft({ price: 20, duration: '30' })]
    expect(adsDiffer(rows)).toBe(true)
    expect(adsDiffer([rows[0], rows[0]])).toBe(false)
    expect(collapseDrafts(rows)).toEqual({ ad_count: 2, total_price: 30, ad_unit_price: null, duration: '30' })
  })
})

describe('package and price per ad', () => {
  const pkg = { ad_count: 5, price: 95000 }
  it('fills count and total; a typed price per ad counts as an edit', () => {
    expect(packageFill(pkg, { ad_count: null, total_price: null })).toEqual({ ad_count: 5, total_price: 95000 })
    const typed = { ad_count: 5, total_price: uniformTotal(5, 20000) }
    expect(overwritesEdits(typed, { ad_count: 5, total_price: 95000 }, pkg)).toBe(true)
  })
})

describe('list helpers', () => {
  it('moves an ad and ignores moves off the end', () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1])
    expect(moveItem([1, 2], 0, -1)).toEqual([1, 2])
  })
  it('saves empty text as null', () =>
    expect(draftColumns(newDraft({ title: '  ', duration: 'x' }), 2)).toMatchObject({ position: 2, title: null, ad_type: null, duration_sec: null }))
})

describe('form overlay', () => {
  it('is a sheet on phones and a drawer from 768px', () => {
    expect([390, 767].map(overlayKind)).toEqual(['sheet', 'sheet'])
    expect([768, 1280, 1920].map(overlayKind)).toEqual(['drawer', 'drawer', 'drawer'])
  })
})
