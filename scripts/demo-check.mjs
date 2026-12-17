// Tests supabase/demo/*.sql on the local database, then screenshots the app with the
// demo data in it. Never touches a real project. Run: node scripts/demo-check.mjs
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { createMock, EMAIL, OWNER, PASSWORD } from './mock-supabase.mjs'

const seed = readFileSync('supabase/demo/seed-demo.sql', 'utf8')
const remove = readFileSync('supabase/demo/delete-demo.sql', 'utf8')
const results = []
const check = (name, ok) => {
  results.push(ok)
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
}

const mock = await createMock()
const db = mock.db
await db.exec(`create table auth.users (id uuid primary key); insert into auth.users values ('${OWNER}')`)
/** Runs a script as the SQL Editor does (no signed-in user) and returns the last result. */
const run = async (sql) => {
  try {
    return (await db.exec(sql)).at(-1).rows[0]
  } catch (error) {
    await db.exec('rollback')
    throw error
  }
}
const refusal = (sql) => run(sql).then(() => null, (e) => e.message)
const tables = ['clients', 'packages', 'projects', 'project_ads', 'scripts', 'payments', 'revisions', 'app_settings']
const snapshot = async () => {
  const out = {}
  for (const t of tables) out[t] = (await db.query(`select * from ${t} order by id`)).rows
  return JSON.stringify(out)
}

// ---- 1. a "real" client, project, payment and itemized ad
await db.exec(`
  insert into clients (owner_id, name) values ('${OWNER}', 'Real Client');
  insert into projects (owner_id, client_id, title, ads_uniform) select '${OWNER}', id, 'Real project', false from clients;
  insert into project_ads (owner_id, project_id, position, price) select '${OWNER}', id, 1, 5000 from projects;
  insert into payments (owner_id, project_id, amount) select '${OWNER}', id, 1000 from projects;
  insert into app_settings (owner_id, follow_up_after_days) values ('${OWNER}', 3);`)
const real = await snapshot()

// ---- 2. guards, then the seed
await db.exec(`insert into auth.users values (gen_random_uuid())`)
check('seed stops with two users', /exactly one user/.test(await refusal(seed)))
await db.exec(`delete from auth.users where id <> '${OWNER}'`)
check('nothing was added', (await snapshot()) === real)
const added = await run(seed)
console.log(added)
check('seed adds 40 clients and 80 projects', Number(added.demo_clients) === 40 && Number(added.demo_projects) === 80)

const one = async (sql) => (await db.query(sql)).rows[0]
const demo = "client_id::text like 'dededede-%'"
check('every row has the owner', (await one(`select count(*)::int as n from (${tables.map((t) => `select owner_id from ${t}`).join(' union all ')}) a where owner_id is distinct from '${OWNER}'`)).n === 0)
check('every stage appears', (await one(`select count(distinct stage)::int as n from projects where ${demo}`)).n === 10)
check('at least 8 itemized projects with 2 to 6 ads', (await one(`select count(*)::int as n from (select p.id from projects p join project_ads a on a.project_id = p.id where ${demo} group by p.id having count(*) between 2 and 6) x`)).n >= 8)
check('totals follow the ads', (await one(`select count(*)::int as n from projects p where not ads_uniform and total_price is distinct from (select sum(price) from project_ads a where a.project_id = p.id)`)).n === 0)
check('uniform totals are count times price', (await one(`select count(*)::int as n from projects where ${demo} and ads_uniform and ad_unit_price is not null and total_price <> ad_count * ad_unit_price`)).n === 0)
check('stage rules hold', (await one(`select count(*)::int as n from projects where ${demo} and (
  (stage in ('accepted','in_production','delivered','revisions','completed') and deal_locked_on is null)
  or (stage in ('delivered','revisions','completed') and delivered_on is null)
  or (stage = 'completed' and ads_delivered is distinct from ad_count)
  or (stage = 'refused' and (refused_on is null or refusal_reason is null)))`)).n === 0)
check('no payment exceeds a price', (await one(`select count(*)::int as n from project_overview where ${demo} and paid_total > coalesce(net_price, paid_total)`)).n === 0)
check('no file paths', (await one('select count(file_path)::int as n from scripts')).n === 0)
check('phones are the fake pattern', (await one(`select count(*)::int as n from clients where id::text like 'dededede-%' and phone !~ '^0300 0000 0\\d\\d$'`)).n === 0)
check('activity dates are spread', (await one(`select count(distinct last_activity_at::date)::int as n from client_overview where id::text like 'dededede-%'`)).n > 8)
const months = []
for (let back = 0; back < 6; back++) {
  months.push(await one(`with m as (select (date_trunc('month', local_today()) - interval '${back} month')::date as first)
    select period_summary(first, (first + interval '1 month - 1 day')::date) as s from m`))
}
console.log(months.map((m) => `inquiries ${m.s.inquiries}, accepted ${m.s.accepted}, refused ${m.s.refused}, delivered ${m.s.delivered}, collected ${m.s.collected}`))
check('each of the last six months has its own figures', new Set(months.map((m) => m.s.collected)).size === 6 && months.every((m) => m.s.collected > 0))

// ---- 3. run it again
const seeded = await snapshot()
check('a second seed stops', /already there/.test(await refusal(seed)))
check('and changes nothing', (await snapshot()) === seeded)

// ---- the app with only the demo data in it
const shots = await createMock()
await shots.db.exec(`create table auth.users (id uuid primary key); insert into auth.users values ('${OWNER}')`)
console.log('demo only', JSON.stringify((await shots.db.exec(seed)).at(-1).rows[0].this_month))
const SUPABASE = 'https://fakeref.supabase.co'
process.env.VITE_SUPABASE_URL = SUPABASE
process.env.VITE_SUPABASE_ANON_KEY = 'fake-anon-key'
const outDir = mkdtempSync(join(tmpdir(), 'bk-demo-'))
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } })
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 4350, host: '127.0.0.1' } })
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }))
mkdirSync('docs/screenshots/demo', { recursive: true })
for (const [width, height] of [[390, 844], [1440, 900]]) {
  const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block', timezoneId: 'Asia/Karachi' })
  await context.route(`${SUPABASE}/**`, async (route) => {
    const r = route.request()
    await route.fulfill(await shots.handle(r.method(), r.url(), await r.allHeaders(), r.postDataBuffer()))
  })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:4350/sign-in')
  await page.getByLabel('Email').fill(EMAIL)
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('region', { name: 'Today' }).getByText(/shoot/).waitFor()
  await page.getByText(/^Rs [1-9]/).first().waitFor()
  const shot = async (name) => {
    await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(500)
    await page.screenshot({ path: `docs/screenshots/demo/${name}-${width}.png`, fullPage: true, style: "nav[aria-label='Main'].fixed, button[aria-label='New'].fixed { display: none !important; }" })
  }
  console.log(width, (await page.getByRole('region', { name: 'Today' }).innerText()).replace(/\s+/g, ' '))
  await shot('home')
  await page.goto('http://127.0.0.1:4350/reminders')
  await page.locator('#later').waitFor()
  if (width === 390) {
    // Every type in every bucket the rules allow.
    const labels = {}
    for (const bucket of ['overdue', 'today', 'tomorrow', 'week', 'later']) {
      const rows = await page.locator(`#${bucket} li[aria-label]`).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')))
      const showAll = page.locator(`#${bucket}`).getByRole('button', { name: /Show all/ })
      if (await showAll.count()) {
        await showAll.click()
        rows.splice(0, rows.length, ...(await page.locator(`#${bucket} li[aria-label]`).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')))))
      }
      const kinds = { delivery: /: Delivery due$/, payment: / pending$/, product: /: Product not received$/, 'follow-up': /: (Follow up|No follow-up date)/, revision: /: (Revision|\d+ revisions? open)/, shoot: /: Shoot$/ }
      labels[bucket] = Object.entries(kinds).map(([kind, pattern]) => [kind, rows.filter((r) => pattern.test(r)).length])
    }
    console.log(Object.fromEntries(Object.entries(labels).map(([b, list]) => [b, list.map(([k, n]) => `${k} ${n}`).join(', ')])))
    const impossible = { overdue: ['shoot'], later: ['revision'] }
    for (const [bucket, list] of Object.entries(labels)) {
      const missing = list.filter(([kind, n]) => !n && !impossible[bucket]?.includes(kind)).map(([kind]) => kind)
      check(`${bucket}: every possible reminder type ${missing.join(', ')}`, missing.length === 0)
    }
  }
  await shot('reminders')
  await page.goto('http://127.0.0.1:4350/clients?filter=all')
  await page.getByText('(demo)').first().waitFor()
  await shot('clients')
  await context.close()
}
await browser.close()
await new Promise((done) => server.httpServer.close(done))
check('the mock understood every request', shots.failures.length === 0)
await shots.db.close()

// ---- 4 to 6. delete, check the real rows, delete again
await db.exec(`insert into projects (owner_id, client_id, package_id, title) select '${OWNER}', id, 'dededede-0000-4000-8002-000000000001', 'Uses demo package' from clients where name = 'Real Client'`)
const before = await snapshot()
check('delete stops if a real project uses a demo package', /use a demo package/.test(await refusal(remove)))
check('and removes nothing', (await snapshot()) === before)
await db.exec("delete from projects where title = 'Uses demo package'")
const removed = await run(remove)
console.log(removed)
check('no demo rows remain', Number(removed.demo_rows_left) === 0)
check('the real rows are identical', (await snapshot()) === real)
const again = await run(remove)
console.log(again)
check('a second delete does nothing harmful', Number(again.demo_rows_left) === 0 && (await snapshot()) === real)

console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`)
process.exit(results.every(Boolean) ? 0 : 1)
