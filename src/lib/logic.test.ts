import { describe, expect, it } from 'vitest'
import { activityLabel, dueLabel, todayISO } from './dates'
import { safeFileName, safeReturnPath, scriptFileProblem, SCRIPT_MAX_BYTES } from './files'
import { overwritesEdits, packageFill, projectTitle, sortProjects, stageChange } from './project-rules'
import { clientSchema, packageSchema, paymentSchema, projectSchema } from './schemas'
import { clientSearchFilter, phoneSearchKey } from './search'

const project = { stage: 'inquiry' as const, deal_locked_on: null, delivered_on: null, ad_count: 5, ads_delivered: 3 }

describe('stageChange', () => {
  it('fills the deal date when accepted, and can undo it', () => {
    const change = stageChange(project, 'accepted', '2026-12-17')
    expect(change.patch).toEqual({ stage: 'accepted', deal_locked_on: '2026-12-17' })
    expect(change.undo).toEqual({ stage: 'inquiry', deal_locked_on: null })
    expect(change.filledDealLocked).toBe(true)
  })
  it('keeps an existing deal date', () => {
    const change = stageChange({ ...project, deal_locked_on: '2026-01-01' }, 'accepted', '2026-12-17')
    expect(change.patch).toEqual({ stage: 'accepted' })
    expect(change.filledDealLocked).toBe(false)
  })
  it('fills the delivery date and asks about remaining ads', () => {
    const change = stageChange(project, 'delivered', '2026-12-17')
    expect(change.patch.delivered_on).toBe('2026-12-17')
    expect(change.askAllDelivered).toBe(true)
    expect(stageChange({ ...project, ads_delivered: 5 }, 'delivered', 'x').askAllDelivered).toBe(false)
    expect(stageChange({ ...project, ad_count: null }, 'delivered', 'x').askAllDelivered).toBe(false)
  })
  it('asks for a reason only on refused', () => {
    expect(stageChange(project, 'refused', 'x').askReason).toBe(true)
    expect(stageChange(project, 'cancelled', 'x')).toMatchObject({ askReason: false, patch: { stage: 'cancelled' } })
  })
})

describe('package prefill', () => {
  const pkg = { ad_count: 5, price: 95000 }
  it('fills count and price, leaving fields the package lacks', () => {
    expect(packageFill(pkg, { ad_count: null, total_price: null })).toEqual({ ad_count: 5, total_price: 95000 })
    expect(packageFill({ ad_count: null, price: 1 }, { ad_count: 3, total_price: null })).toEqual({ ad_count: 3, total_price: 1 })
  })
  it('does not ask when fields are empty or still as filled', () => {
    expect(overwritesEdits({ ad_count: null, total_price: null }, null, pkg)).toBe(false)
    expect(overwritesEdits({ ad_count: 2, total_price: 40000 }, { ad_count: 2, total_price: 40000 }, pkg)).toBe(false)
  })
  it('asks when a typed value would be replaced', () => {
    expect(overwritesEdits({ ad_count: 2, total_price: 38000 }, { ad_count: 2, total_price: 40000 }, pkg)).toBe(true)
    expect(overwritesEdits({ ad_count: 7, total_price: null }, null, pkg)).toBe(true)
  })
})

describe('project order and titles', () => {
  const p = (id: string, is_active: boolean, delivery_due_on: string | null, updated_at: string) => ({ id, is_active, delivery_due_on, updated_at })
  it('puts active first by due date, then the rest by last update', () => {
    const sorted = sortProjects([p('old', false, null, '1'), p('nodate', true, null, '1'), p('later', true, '2026-05-01', '1'), p('soon', true, '2026-01-01', '1'), p('new', false, '2026-01-01', '2')])
    expect(sorted.map((x) => x.id)).toEqual(['soon', 'later', 'nodate', 'new', 'old'])
  })
  it('numbers untitled projects by creation', () => {
    const siblings = [{ id: 'b', created_at: '2' }, { id: 'a', created_at: '1' }]
    expect(projectTitle({ id: 'b', title: null }, siblings)).toBe('Project #2')
    expect(projectTitle({ id: 'b', title: 'Eid' }, siblings)).toBe('Eid')
  })
})

describe('phone search', () => {
  it.each(['0319 123-4567', '+92 319 1234567', '92 319 1234567', '00923191234567', '3191234567'])('%s -> 3191234567', (input) =>
    expect(phoneSearchKey(input)).toBe('3191234567'),
  )
  it('keeps partial numbers', () => {
    expect(phoneSearchKey('0319')).toBe('319')
    expect(phoneSearchKey('+92 31')).toBe('31')
  })
  it('searches phones only for phone-like text', () => {
    expect(clientSearchFilter('0319 12')).toContain('phone_search.ilike."*31912*"')
    expect(clientSearchFilter('Studio 92')).not.toContain('phone_search')
    expect(clientSearchFilter('  ')).toBeNull()
  })
  it('neutralises filter syntax and wildcards', () => {
    expect(clientSearchFilter('a,b)')).toBe('name.ilike."*a,b)*",business_name.ilike."*a,b)*"')
    expect(clientSearchFilter('50%')).toContain('"*50\\\\%*"')
    expect(clientSearchFilter('say "hi"')).toContain('\\"hi\\"')
  })
})

describe('schemas', () => {
  const client = { name: ' Ali ', business_name: '  ', phone: '0319 1234567', whatsapp_same: true, whatsapp: '0300 0000000', email: '', instagram: '', city: '', notes: '' }
  it('requires only the name, trims, and saves empty as null', () => {
    expect(clientSchema.parse(client)).toEqual({ name: 'Ali', business_name: null, phone: '0319 1234567', whatsapp: null, email: null, instagram: null, city: null, notes: null })
    expect(clientSchema.safeParse({ ...client, name: ' ' }).success).toBe(false)
  })
  it('stores WhatsApp only when it differs from the phone', () => {
    expect(clientSchema.parse({ ...client, whatsapp_same: false }).whatsapp).toBe('0300 0000000')
    expect(clientSchema.parse({ ...client, whatsapp_same: false, whatsapp: ' ' }).whatsapp).toBeNull()
  })
  it('validates email only when filled', () => {
    expect(clientSchema.safeParse({ ...client, email: 'nope' }).success).toBe(false)
    expect(clientSchema.parse({ ...client, email: 'a@b.co' }).email).toBe('a@b.co')
  })
  const base = { client_id: 'c', title: '', package_id: '', requirement: '', ad_types: [], platforms: [], ads_uniform: true, ad_count: '', ad_duration_sec: '', ad_unit_price: null, stage: 'inquiry', deal_locked_on: null, delivery_due_on: null, shoot_on: null, total_price: null, discount: null, notes: '' }
  it('accepts a project with only a client', () => {
    expect(projectSchema.parse(base)).toMatchObject({ client_id: 'c', ad_count: null, total_price: null, package_id: null })
  })
  it('rejects bad counts and money', () => {
    expect(projectSchema.safeParse({ ...base, ad_count: '2.5' }).success).toBe(false)
    expect(projectSchema.safeParse({ ...base, total_price: -1 }).success).toBe(false)
    expect(projectSchema.safeParse({ ...base, total_price: 1.234 }).success).toBe(false)
    expect(projectSchema.safeParse({ ...base, client_id: '' }).success).toBe(false)
  })
  it('requires a payment amount and a package name', () => {
    const payment = { amount: null, paid_on: null, kind: null, method: null, reference: '', notes: '' }
    expect(paymentSchema.safeParse(payment).success).toBe(false)
    expect(paymentSchema.parse({ ...payment, amount: 0 }).amount).toBe(0)
    expect(packageSchema.safeParse({ name: '', description: '', ad_count: '', price: null, is_active: true }).success).toBe(false)
  })
})

describe('dates', () => {
  it('uses the local calendar day, also just after midnight', () => {
    expect(todayISO(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01')
    expect(todayISO(new Date(2026, 0, 1, 23, 55))).toBe('2026-01-01')
  })
  it('labels due dates', () => {
    const today = '2026-12-31'
    expect(dueLabel('2026-12-31', today)).toBe('Today')
    expect(dueLabel('2027-01-01', today)).toBe('Tomorrow')
    expect(dueLabel('2026-12-29', today)).toBe('2 days late')
    expect(dueLabel('2026-12-30', today)).toBe('1 day late')
    expect(dueLabel('2027-02-01', today)).toBe('1 Feb 2027')
  })
  it('labels activity', () => {
    const now = new Date(2026, 11, 17, 9)
    expect(activityLabel(new Date(2026, 11, 16, 23).toISOString(), now)).toBe('Yesterday')
  })
})

describe('files and return paths', () => {
  it('checks type and size', () => {
    expect(scriptFileProblem({ name: 'a.PDF', size: 10 })).toBeNull()
    expect(scriptFileProblem({ name: 'a.exe', size: 10 })).toMatch(/PDF/)
    expect(scriptFileProblem({ name: 'a.pdf', size: SCRIPT_MAX_BYTES + 1 })).toMatch(/larger/)
  })
  it('sanitises storage names', () => {
    expect(safeFileName('Eid ad (final) v2.pdf')).toBe('Eid-ad-final-v2.pdf')
    expect(safeFileName('../../x.txt')).not.toContain('/')
    expect(safeFileName('اسکرپٹ.pdf')).toMatch(/pdf$/)
  })
  it('only returns to paths inside the app', () => {
    expect(safeReturnPath('/clients/1?x=2')).toBe('/clients/1?x=2')
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '/sign-in', undefined]) expect(safeReturnPath(bad)).toBe('/')
  })
})
