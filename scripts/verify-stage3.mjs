// Reminders and Home checks, run by verify.mjs for each width and theme.
import { createMock, EMAIL, OWNER, PASSWORD } from './mock-supabase.mjs'

/** The app's and the database's "today" in these runs. */
export const TIME_ZONE = 'Asia/Karachi'
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())
const day = (n) => new Date(Date.parse(`${today()}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

// One client per case, so each reminder is easy to find.
const cases = [
  ['Uniform Today', { stage: 'accepted', delivery_due_on: 0, ad_count: 3, total_price: 30000 }],
  ['Itemized Late', { stage: 'in_production', delivery_due_on: -3, ads_uniform: false }],
  ['Tomorrow Co', { stage: 'accepted', delivery_due_on: 1 }],
  ['Week Co', { stage: 'accepted', delivery_due_on: 4 }],
  ['Later Co', { stage: 'accepted', delivery_due_on: 20 }],
  ['Unpaid Done', { stage: 'completed', delivered_on: -2, total_price: 12500 }],
  ['Product Co', { stage: 'accepted', product_status: 'awaiting', product_expected_on: 1 }],
  ['Follow Old', { stage: 'script_sent' }],
  ['Follow Set', { stage: 'negotiating', follow_up_on: 0 }],
  ['Follow None', { stage: 'script_sent' }],
  ['One Revision', { stage: 'accepted' }],
  ['Two Revisions', { stage: 'accepted' }],
  ['Shoot Today', { stage: 'accepted', shoot_on: 0 }],
  ['Shoot Yesterday', { stage: 'accepted', shoot_on: -1 }],
  ['Refused Co', { stage: 'refused', delivery_due_on: 0, shoot_on: 0 }],
]

export async function seed(mock) {
  for (const [name, values] of cases) {
    const columns = Object.entries(values).map(([k, v]) => [k, k.endsWith('_on') ? `'${day(v)}'` : typeof v === 'string' ? `'${v}'` : v])
    await mock.db.exec(`
      with c as (insert into clients (owner_id, name, phone) values ('${OWNER}', '${name}', '0319 1234567') returning id)
      insert into projects (owner_id, client_id, title, ${columns.map(([k]) => k)})
      select '${OWNER}', id, '${name} job', ${columns.map(([, v]) => v)} from c`)
  }
  const child = (table, client, columns, values) =>
    mock.db.exec(`insert into ${table} (owner_id, project_id, ${columns}) select p.owner_id, p.id, ${values} from projects p where p.title = '${client} job'`)
  await child('project_ads', 'Itemized Late', 'position', '1')
  await child('project_ads', 'Itemized Late', 'position', '2')
  await child('scripts', 'Follow Old', 'sent_on', `'${day(-4)}'`)
  await child('revisions', 'One Revision', 'requested_on, details', `'${day(-2)}', 'Shorten the intro'`)
  await child('revisions', 'Two Revisions', 'requested_on', `'${day(0)}'`)
  await child('revisions', 'Two Revisions', 'requested_on', `'${day(0)}'`)
  // Money received this month and last, on a job with no price, so no balance appears.
  await child('payments', 'Later Co', 'amount, paid_on', `7000, '${day(0)}'`)
  await child('payments', 'Later Co', 'amount, paid_on', `3000, '${day(-31)}'`)
}

export async function remindersFlow({ open, check, shot, layout, appears, app, scheme, width }) {
  const height = { 360: 780, 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1000 }[width]
  const laptop = width >= 1024
  const mock = await createMock()
  await seed(mock)
  const page = await open({ width, height, scheme, mock })
  const tag = `${width} ${scheme}:`
  const snap = (name, full) => shot(page, `${name}-${width}-${scheme}`, full)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  const item = (client, label = '') => page.getByRole('listitem', { name: new RegExp(`^${client}: ${label}`) })
  const value = async (sql) => (await mock.db.query(sql)).rows[0]
  const project = (client) => value(`select stage, ads_delivered, delivered_on::text, product_status, product_received_on::text, follow_up_on::text from projects where title = '${client} job'`)
  const markDone = (client, label) => item(client, label).getByRole('button', { name: 'Mark done' }).click()
  const toastUndo = () => page.locator('.toast-viewport').getByRole('button', { name: 'Undo' }).last().click()
  const inSection = async (bucket, client) => appears(page.locator(`#${bucket}`).getByRole('listitem', { name: new RegExp(`^${client}:`) }))
  const count = (selector) => page.locator(selector).count()
  const gone = async (row) => {
    await page.locator('[role="dialog"], [role="alertdialog"]').first().waitFor({ state: 'detached' })
    await row.waitFor({ state: 'detached' })
  }

  try {
    await page.goto(`${app}/sign-in`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await button('Sign in').click()
    await page.waitForURL(`${app}/`)

    // ---- Home
    const card = page.getByRole('region', { name: 'Today' })
    await appears(card.getByText('2 follow-ups due'))
    const flat = (await card.innerText()).replace(/\s+/g, ' ')
    check(`${tag} Today card counts (${flat})`, flat === 'Today 1 Deliveries today 3 Overdue 2 Payments pending 2 follow-ups due · 1 shoot today')
    check(`${tag} Up next lists five`, (await page.getByRole('region', { name: 'Up next' }).getByRole('listitem').count()) === 5)
    await appears(page.getByText('Rs 7,000'))
    await layout(page, width, tag, 'home')
    const cut = await page.locator('main p').evaluateAll((all) => all.filter((e) => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
    check(`${tag} no Home figure is cut off ${cut.join(', ')}`, cut.length === 0)
    await snap('home', true)

    // ---- each Today link lands on the matching view
    const links = [
      [/Deliveries today/, '?type=delivery', 'Delivery due', 5],
      [/Payments pending/, '?type=payment', 'pending', 2],
      [/follow-ups due/, '?type=follow-up', 'Follow|No follow-up', 3],
      [/shoot today/, '?type=shoot', 'Shoot', 1],
    ]
    for (const [name, query, label, rows] of links) {
      await nav('Home')
      await card.getByRole('link', { name }).click()
      await page.waitForURL(`${app}/reminders${query}`)
      await appears(page.locator('main li[aria-label]'))
      const labels = await page.locator('main li[aria-label]').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')))
      check(`${tag} ${query} shows only its ${rows}`, labels.length === rows && labels.every((l) => new RegExp(label).test(l)))
      if (query === '?type=payment') await snap('reminders-filtered', true)
    }
    await nav('Home')
    await card.getByRole('link', { name: /Overdue/ }).click()
    await page.waitForURL(`${app}/reminders#overdue`)
    check(`${tag} Overdue link lands on the section`, await appears(page.locator('#overdue')))

    // ---- the page matches Home
    await nav('Reminders')
    check(`${tag} total count`, await appears(page.getByText('14 items')))
    const sizes = []
    for (const bucket of ['overdue', 'today', 'tomorrow', 'week', 'later']) sizes.push(await count(`#${bucket} li`))
    check(`${tag} sections are 3, 6, 2, 2, 1 (${sizes})`, sizes.join() === '3,6,2,2,1')
    check(`${tag} yesterday's shoot is gone`, (await item('Shoot Yesterday').count()) === 0)
    if (width < 1024) {
      const heights = await page.locator('main li[aria-label]').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height))
      check(`${tag} reminder rows are about 100px (${Math.round(Math.max(...heights))})`, Math.max(...heights) <= 104)
    }
    check(`${tag} payments pending matches Home`, (await count('#overdue li[aria-label*="pending"], #today li[aria-label*="pending"]')) === 2)
    check(`${tag} deliveries today matches Home`, (await count('#today li[aria-label*="Delivery due"]')) === 1)
    check(`${tag} refused jobs never show`, (await item('Refused Co').count()) === 0)
    check(`${tag} shoots have no Mark done`, (await item('Shoot Today').getByRole('button', { name: 'Mark done' }).count()) === 0)
    const visible = await page.getByRole('button', { name: 'Mark done' }).evaluateAll((all) =>
      all.every((e) => {
        for (let node = e; node; node = node.parentElement) if (getComputedStyle(node).opacity !== '1' || getComputedStyle(node).visibility !== 'visible') return false
        return e.getBoundingClientRect().height >= 36
      }),
    )
    check(`${tag} row actions are visible without hover`, visible && (await page.getByRole('button', { name: 'Mark done' }).count()) === 13)
    const targets = await page.locator('main li[aria-label] a[aria-label], main li[aria-label] button').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height))
    check(`${tag} row actions keep their tap size`, targets.every((h) => h >= (width < 1024 ? 44 : 36)))
    const chips = page.getByRole('group', { name: 'Filter reminders' })
    await chips.getByRole('button', { name: /Delivery due/ }).click()
    await chips.getByRole('button', { name: /Payment pending/ }).click()
    check(`${tag} filters combine in the URL`, page.url().includes('type=delivery%2Cpayment') || page.url().includes('type=delivery,payment'))
    await nav('Reminders')
    await layout(page, width, tag, 'reminders')
    await snap('reminders-full', true)

    // ---- delivery, uniform
    await markDone('Uniform Today', 'Delivery')
    const confirm = page.getByRole('alertdialog')
    check(`${tag} delivery asks, with both options on`, (await confirm.getByRole('checkbox', { name: 'Mark all ads delivered' }).isChecked()) && (await confirm.getByRole('checkbox', { name: 'Move stage to Delivered' }).isChecked()))
    await snap('mark-delivery')
    await confirm.getByRole('button', { name: 'Mark delivered' }).click()
    await gone(item('Uniform Today', 'Delivery'))
    let p = await project('Uniform Today')
    check(`${tag} delivery sets date, ads and stage`, p.stage === 'delivered' && p.ads_delivered === 3 && p.delivered_on === day(0))
    await toastUndo()
    check(`${tag} delivery Undo brings the row back`, await appears(item('Uniform Today', 'Delivery')))
    p = await project('Uniform Today')
    check(`${tag} delivery Undo restores everything`, p.stage === 'accepted' && p.ads_delivered === 0 && p.delivered_on === null)

    // ---- delivery, itemized
    await markDone('Itemized Late', 'Delivery')
    await confirm.getByRole('button', { name: 'Mark delivered' }).click()
    await gone(item('Itemized Late'))
    const ticked = async () => (await value('select count(delivered_on)::int as n from project_ads')).n
    check(`${tag} itemized delivery ticks every ad`, (await ticked()) === 2 && (await project('Itemized Late')).ads_delivered === 2)
    await toastUndo()
    await appears(item('Itemized Late'))
    check(`${tag} itemized Undo unticks them`, (await ticked()) === 0 && (await project('Itemized Late')).stage === 'in_production')

    // ---- payment
    await markDone('Unpaid Done', 'Rs')
    const drawer = page.getByRole('dialog', { name: 'Add payment' })
    check(`${tag} payment is pre-filled`, (await drawer.getByRole('textbox', { name: 'Amount' }).inputValue()) === '12,500' && (await drawer.getByRole('combobox', { name: 'Kind' }).innerText()) === 'Final')
    await snap('mark-payment')
    await drawer.getByRole('button', { name: 'Save' }).click()
    await gone(item('Unpaid Done'))
    check(`${tag} saving the payment clears it`, (await value("select count(*)::int as n from payments where amount = 12500 and kind = 'final'")).n === 1)

    // ---- product
    await markDone('Product Co', 'Product')
    await snap('mark-product')
    await confirm.getByRole('button', { name: 'Mark received' }).click()
    await gone(item('Product Co'))
    p = await project('Product Co')
    check(`${tag} product is received today`, p.product_status === 'received' && p.product_received_on === day(0))
    await toastUndo()
    await appears(item('Product Co'))
    p = await project('Product Co')
    check(`${tag} product Undo restores it`, p.product_status === 'awaiting' && p.product_received_on === null)

    // ---- follow-up
    const followUp = page.getByRole('dialog', { name: 'Follow up' })
    await markDone('Follow Old', 'Follow')
    await snap('mark-followup')
    await followUp.getByRole('button', { name: '7 days' }).click()
    check(`${tag} 7 days moves it to Later`, await inSection('later', 'Follow Old'))
    await toastUndo()
    check(`${tag} follow-up Undo moves it back`, await inSection('overdue', 'Follow Old'))
    await markDone('Follow Set', 'Follow')
    await followUp.getByRole('button', { name: '3 days' }).click()
    check(`${tag} 3 days moves it to This week`, await inSection('week', 'Follow Set'))
    await markDone('Follow None', 'No follow-up')
    await followUp.getByRole('button', { name: 'Update stage' }).click()
    await page.getByRole('menuitem', { name: 'Accepted' }).click()
    await gone(item('Follow None'))
    check(`${tag} updating the stage clears the follow-up`, (await project('Follow None')).stage === 'accepted' && (await followUp.count()) === 0)

    // ---- revisions
    await markDone('One Revision', 'Revision')
    await appears(confirm.getByText('Shorten the intro', { exact: false }))
    await snap('mark-revision')
    await confirm.getByRole('button', { name: 'Mark done' }).click()
    await gone(item('One Revision'))
    const openRevisions = async () => (await value("select count(*)::int as n from revisions where details = 'Shorten the intro' and done_on is null")).n
    check(`${tag} the revision is closed`, (await openRevisions()) === 0)
    await toastUndo()
    check(`${tag} revision Undo reopens it`, (await appears(item('One Revision'))) && (await openRevisions()) === 1)
    await markDone('Two Revisions', '2 revisions')
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}#revisions$/)
    check(`${tag} several revisions open the project's list`, await appears(page.getByRole('region', { name: /Revisions/ })))

    // ---- month switcher
    await nav('Home')
    const month = page.getByRole('group', { name: 'Month' })
    const tile = async (label) => (await page.locator('p', { hasText: label }).first().locator('xpath=ancestor::div[1]').innerText()).replace(/\s+/g, ' ')
    await appears(page.getByText('Rs 19,500'))
    check(`${tag} next month is off at the current one`, await month.getByRole('button', { name: /Next month/ }).isDisabled())
    const before = [await tile('Collected'), await tile('Outstanding'), await tile('Active projects')]
    await month.getByRole('button', { name: 'Previous month' }).click()
    check(`${tag} last month shows its own money`, await appears(page.getByText('Rs 3,000')))
    const after = [await tile('Collected'), await tile('Outstanding'), await tile('Active projects')]
    check(`${tag} "now" tiles do not move with the month`, before[0] !== after[0] && before[1] === after[1] && before[2] === after[2])
    check(`${tag} next month works again`, await month.getByRole('button', { name: 'Next month' }).isEnabled())

    // ---- nothing due, then first use
    await mock.db.exec("delete from payments where amount = 12500; update projects set stage = 'cancelled'")
    await page.goto(`${app}/reminders`)
    check(`${tag} all caught up`, await appears(page.getByRole('heading', { name: "You're all caught up" })))
    await layout(page, width, tag, 'caught up')
    await snap('reminders-empty')
    await mock.db.exec('delete from projects')
    await nav('Home')
    check(`${tag} first use keeps the empty state`, (await appears(page.getByRole('heading', { name: 'Add your first project' }))) && (await page.getByRole('region', { name: 'Today' }).count()) === 0)
    await snap('home-first-use')
    check(`${tag} stage 3: the mock understood every request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} stage 3 flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    await page.screenshot({ path: `${process.env.TEMP}/bk-fail3-${width}-${scheme}.png` })
  }
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await page.context().close()
  await mock.db.close()
}
