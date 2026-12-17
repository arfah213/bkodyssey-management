import { describe, expect, it } from 'vitest'
import { canGoForward, greeting, monthLabel, monthOf, monthRange, shiftMonth } from './calendar-text'
import { bucketOf, buildReminders, parseTypes, relativeDay, todayCounts, upNext, type ReminderRow } from './reminders'

const TODAY = '2026-12-17'
let serial = 0
const row = (values: Partial<ReminderRow> = {}): ReminderRow => {
  serial++
  return {
    id: `p${serial}`,
    client_id: `c${serial}`,
    client_name: `Client ${serial}`,
    title: `Job ${serial}`,
    created_at: '2026-01-01',
    stage: 'accepted',
    is_active: true,
    is_billable: true,
    balance: null,
    delivery_due_on: null,
    delivered_on: null,
    product_status: 'not_needed',
    product_expected_on: null,
    follow_up_on: null,
    shoot_on: null,
    last_script_sent_on: null,
    open_revisions: 0,
    oldest_open_revision_on: null,
    oldest_open_revision_details: null,
    ...values,
  }
}
const build = (rows: ReminderRow[], days = 3, today = TODAY) => buildReminders(rows, days, today)
const only = (values: Partial<ReminderRow>, days = 3, today = TODAY) => build([row(values)], days, today)

describe('buckets and relative days', () => {
  it.each([
    ['2026-12-16', 'overdue', '1 day late'],
    ['2026-12-15', 'overdue', '2 days late'],
    ['2026-12-17', 'today', 'Today'],
    ['2026-12-18', 'tomorrow', 'Tomorrow'],
    ['2026-12-19', 'week', 'Sat 19 Dec'],
    ['2026-12-23', 'week', 'Wed 23 Dec'],
    ['2026-12-24', 'later', '24 Dec'],
    ['2027-01-03', 'later', '3 Jan'],
  ])('%s is %s, "%s"', (due, bucket, text) => {
    expect(bucketOf(due, TODAY)).toBe(bucket)
    expect(relativeDay(due, TODAY)).toBe(text)
  })
  it('rolls over months and years', () => {
    expect(bucketOf('2027-01-01', '2026-12-31')).toBe('tomorrow')
    expect(bucketOf('2026-03-01', '2026-02-28')).toBe('tomorrow')
    expect(bucketOf('2028-02-29', '2028-03-01')).toBe('overdue')
  })
})

describe('delivery', () => {
  it('needs a due date and no delivery date', () => {
    expect(only({ delivery_due_on: TODAY })).toMatchObject([{ type: 'delivery', label: 'Delivery due', bucket: 'today' }])
    expect(only({ delivery_due_on: TODAY, delivered_on: TODAY })).toEqual([])
    expect(only({})).toEqual([])
  })
  it('works the same for itemized and uniform projects, which share these columns', () => {
    expect(only({ delivery_due_on: '2026-12-10', stage: 'in_production' })).toMatchObject([{ bucket: 'overdue', relative: '7 days late' }])
  })
})

describe('payment', () => {
  it('uses the delivery date, else the due date, else today', () => {
    const base = { balance: 65000 }
    expect(only({ ...base, delivered_on: '2026-12-01', delivery_due_on: '2026-12-30' })[0].due).toBe('2026-12-01')
    expect(only({ ...base, delivery_due_on: '2026-12-30' }).find((i) => i.type === 'payment')!.due).toBe('2026-12-30')
    expect(only(base)).toMatchObject([{ type: 'payment', due: TODAY, label: 'Rs 65,000 pending', amount: 65000 }])
  })
  it('shows a completed, unpaid job, and only its payment', () => {
    const items = only({ stage: 'completed', is_active: false, balance: 500, delivery_due_on: TODAY, shoot_on: TODAY, open_revisions: 1, product_status: 'awaiting' })
    expect(items.map((i) => i.type)).toEqual(['payment'])
  })
  it('needs a billable project with money owed', () => {
    expect(only({ is_billable: false, stage: 'negotiating', balance: 500, follow_up_on: TODAY }).map((i) => i.type)).toEqual(['follow-up'])
    expect(only({ balance: 0 })).toEqual([])
    expect(only({ balance: -100 })).toEqual([])
  })
})

it.each(['refused', 'cancelled'] as const)('shows nothing for a %s project', (stage) => {
  expect(only({ stage, is_active: false, is_billable: false, balance: 100, delivery_due_on: TODAY, shoot_on: TODAY, product_status: 'awaiting', open_revisions: 2 })).toEqual([])
})

describe('product', () => {
  it('shows while awaiting, on the expected date or today', () => {
    expect(only({ product_status: 'awaiting', product_expected_on: '2026-12-20' })).toMatchObject([{ type: 'product', due: '2026-12-20', label: 'Product not received' }])
    expect(only({ product_status: 'awaiting' })[0].due).toBe(TODAY)
    expect(only({ product_status: 'received' })).toEqual([])
  })
})

describe('follow-up', () => {
  const sent = { stage: 'script_sent' as const, is_billable: false }
  it('prefers a set date', () => {
    expect(only({ ...sent, follow_up_on: '2026-12-25', last_script_sent_on: '2026-12-13' })).toMatchObject([
      { type: 'follow-up', due: '2026-12-25', label: 'Follow up (script sent 4 days ago)' },
    ])
    expect(only({ ...sent, follow_up_on: TODAY })[0].label).toBe('Follow up')
  })
  it('counts from the latest sent script, using the setting', () => {
    expect(only({ ...sent, last_script_sent_on: '2026-12-13' }, 3)[0]).toMatchObject({ due: '2026-12-16', bucket: 'overdue' })
    expect(only({ ...sent, last_script_sent_on: '2026-12-13' }, 7)[0]).toMatchObject({ due: '2026-12-20', bucket: 'week' })
    expect(only({ ...sent, last_script_sent_on: '2026-12-16' })[0].label).toBe('Follow up (script sent 1 day ago)')
  })
  it('is due today with no date at all', () => {
    expect(only({ ...sent })).toMatchObject([{ due: TODAY, label: 'No follow-up date' }])
  })
  it('is only for script sent and negotiating', () => {
    expect(only({ stage: 'negotiating', is_billable: false })).toHaveLength(1)
    expect(only({ stage: 'inquiry', is_billable: false, follow_up_on: TODAY })).toEqual([])
  })
})

describe('revisions', () => {
  it('is one item per project, two days after the oldest open request', () => {
    expect(only({ open_revisions: 1, oldest_open_revision_on: '2026-12-15', oldest_open_revision_details: 'Shorten the intro' })).toMatchObject([
      { type: 'revision', due: TODAY, label: 'Revision: Shorten the intro' },
    ])
    expect(only({ open_revisions: 2, oldest_open_revision_on: TODAY, oldest_open_revision_details: 'x' })[0]).toMatchObject({ label: '2 revisions open', due: '2026-12-19' })
    expect(only({ open_revisions: 1 })[0]).toMatchObject({ label: '1 revision open', due: TODAY })
  })
})

describe('shoot', () => {
  it('shows from today on, and is never overdue', () => {
    expect(only({ shoot_on: '2027-01-05' })).toMatchObject([{ type: 'shoot', bucket: 'later' }])
    expect(only({ shoot_on: TODAY })[0].bucket).toBe('today')
    expect(only({ shoot_on: '2026-12-16' })).toEqual([])
    expect(only({ shoot_on: '2026-12-15' })).toEqual([])
  })
})

describe('order and titles', () => {
  it('sorts by date, then type, then client name, whatever the input order', () => {
    const rows = [
      row({ client_name: 'Zed', delivery_due_on: TODAY }),
      row({ client_name: 'Amy', delivery_due_on: TODAY }),
      row({ client_name: 'Bob', delivery_due_on: '2026-12-01', delivered_on: null, shoot_on: TODAY, product_status: 'awaiting', balance: 5 }),
    ]
    const shape = (list: ReminderRow[]) => build(list).map((i) => `${i.due.slice(5)} ${i.type} ${i.client_name}`)
    expect(shape(rows)).toEqual([
      '12-01 delivery Bob',
      '12-01 payment Bob',
      '12-17 delivery Amy',
      '12-17 delivery Zed',
      '12-17 shoot Bob',
      '12-17 product Bob',
    ])
    expect(shape([...rows].reverse())).toEqual(shape(rows))
  })
  it('gives stable ids and numbers untitled projects per client', () => {
    const rows = [
      row({ id: 'a', client_id: 'c', title: null, created_at: '2026-01-01', delivery_due_on: TODAY }),
      row({ id: 'b', client_id: 'c', title: null, created_at: '2026-02-01', delivery_due_on: TODAY }),
    ]
    expect(build(rows).map((i) => [i.id, i.project_title])).toEqual([['delivery:a', 'Project #1'], ['delivery:b', 'Project #2']])
  })
})

describe('Home', () => {
  const items = build([
    row({ delivery_due_on: TODAY, balance: 10 }),
    row({ delivery_due_on: '2026-12-10' }),
    row({ balance: 10, delivered_on: '2026-12-01' }),
    row({ balance: 10, delivery_due_on: '2027-02-01' }),
    row({ stage: 'script_sent', is_billable: false }),
    row({ shoot_on: TODAY }),
  ])
  it('counts for the Today card', () => expect(todayCounts(items)).toEqual({ deliveries: 1, overdue: 2, payments: 2, followUps: 1, shoots: 1 }))
  it('lists what is next, from today on', () => {
    expect(upNext(items)).toHaveLength(5)
    expect(upNext(items).every((i) => i.bucket !== 'overdue')).toBe(true)
  })
  it('reads the filter from the URL', () => {
    expect(parseTypes('payment,nonsense,follow-up')).toEqual(['payment', 'follow-up'])
    expect(parseTypes(null)).toEqual([])
  })
})

describe('greeting and month switcher', () => {
  it.each([[4, 'Good evening'], [5, 'Good morning'], [11, 'Good morning'], [12, 'Good afternoon'], [16, 'Good afternoon'], [17, 'Good evening'], [23, 'Good evening']])(
    '%s:00 is "%s"', (hour, text) => expect(greeting(hour)).toBe(text),
  )
  it('steps months across a year, and stops at the current one', () => {
    expect(monthOf(TODAY)).toBe('2026-12-01')
    expect(shiftMonth('2027-01-01', -1)).toBe('2026-12-01')
    expect(monthLabel('2026-12-01')).toBe('December 2026')
    expect(monthRange('2028-02-01')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(canGoForward('2026-12-01', TODAY)).toBe(false)
    expect(canGoForward('2026-11-01', TODAY)).toBe(true)
  })
})
