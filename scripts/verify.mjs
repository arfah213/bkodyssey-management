// Browser check and screenshots. Run: node scripts/verify.mjs  (or e.g. "1280 light")
// Serves a production build with the vercel.json headers and answers Supabase requests
// from scripts/mock-supabase.mjs (the real migrations in PGlite), so no project or
// account is needed. Uses installed Chrome or Edge.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { createServer as createHttp } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { build, createServer } from 'vite'
import { createMock, EMAIL, OWNER, PASSWORD } from './mock-supabase.mjs'
import { remindersFlow, TIME_ZONE } from './verify-stage3.mjs'
import { exportFlow } from './verify-stage4.mjs'
import { stage5Flow } from './verify-stage5.mjs'
import { ANDROID, androidFlow } from './verify-stage55.mjs'
import { invoiceFlow } from './verify-stage6.mjs'

const SUPABASE = 'https://fakeref.supabase.co'
process.env.VITE_SUPABASE_URL = SUPABASE
process.env.VITE_SUPABASE_ANON_KEY = 'fake-anon-key'
const out = 'docs/screenshots/stage-5'
mkdirSync(out, { recursive: true })

const outDir = mkdtempSync(join(tmpdir(), 'bk-verify-'))
await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } })

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' }
let root = outDir
const server = createHttp((req, res) => {
  let file = join(root, decodeURIComponent(req.url.split('?')[0]))
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html')
  for (const { key, value } of vercel.headers[0].headers) res.setHeader(key, value)
  res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream')
  res.end(readFileSync(file))
})
await new Promise((resolve) => server.listen(4319, '127.0.0.1', resolve))
const app = 'http://127.0.0.1:4319'

const nextDir = mkdtempSync(join(tmpdir(), 'bk-verify-next-'))
process.env.VITE_SUPABASE_ANON_KEY = 'fake-anon-key-next'
await build({ logLevel: 'error', build: { outDir: nextDir, emptyOutDir: true } })
process.env.VITE_SUPABASE_ANON_KEY = 'fake-anon-key'
/** Deploys the second build, or goes back to the first. */
export const deploy = (next) => {
  root = next ? nextDir : outDir
}

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }))
const problems = []
const results = []
const check = (name, ok) => {
  results.push([name, ok])
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`)
}

async function open({ width, height, scheme = 'light', mock, serviceWorkers = 'block', net = {}, userAgent, init }) {
  const android = width === 360 ? { userAgent: ANDROID, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: scheme, serviceWorkers, timezoneId: TIME_ZONE, ...android, ...(userAgent && { userAgent }) })
  if (init) await context.addInitScript(init)
  context.setDefaultTimeout(20_000)
  await context.route(`${SUPABASE}/**`, async (route) => {
    const request = route.request()
    // `net.mode` lets a check cut the line, or answer as a paused project does.
    if (net.mode === 'cut') return route.abort('internetdisconnected')
    if (net.mode === 'slow') await new Promise((resolve) => setTimeout(resolve, 2500))
    if (net.mode === 'paused') return route.fulfill({ status: 540, headers: { 'access-control-allow-origin': '*' }, body: '' })
    await route.fulfill(await mock.handle(request.method(), request.url(), await request.allHeaders(), request.postDataBuffer()))
  })
  const page = await context.newPage()
  const goto = page.goto.bind(page)
  page.goto = async (...args) => {
    await page.waitForTimeout(150)
    return goto(...args)
  }
  page.on('pageerror', (e) => /Failed to fetch|dynamically imported module/.test(e.message) || problems.push(e.message))
  page.on('console', (m) => {
    // The deliberate wrong-password attempt logs a failed request.
    // So do the failures the export checks cause on purpose (500).
    if (m.type() === 'error' && !/status of (400|500|540)|ERR_INTERNET_DISCONNECTED|ERR_FAILED|Failed to fetch|dynamically imported module/.test(m.text())) problems.push(m.text())
  })
  return page
}
const appears = (locator) => locator.first().waitFor().then(() => true, () => false)

// Screenshots leave out toasts; full-page ones also drop what is fixed to the window.
const HIDE_TOASTS = '.toast-viewport { visibility: hidden !important; }'
const HIDE_FIXED = `${HIDE_TOASTS} nav[aria-label='Main'].fixed, button[aria-label='New'].fixed { display: none !important; } .sticky.z-20 { position: static !important; }`
async function shot(page, name, full, toasts) {
  await page.evaluate(() => document.fonts.ready)
  if (full) await page.evaluate(() => scrollTo(0, 0))
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${out}/${name}.png`, animations: 'disabled', fullPage: full, style: toasts ? '' : full ? HIDE_FIXED : HIDE_TOASTS })
}

const addClients = (mock) =>
  mock.db.exec(`
    with c as (
      insert into clients (owner_id, name, business_name, phone) values
        ('${OWNER}', 'Bilal Ahmed', 'Ahmed Motors', '0300 5556677'),
        ('${OWNER}', 'Sana Malik', 'Malik Textiles', '0321 8889900'),
        ('${OWNER}', 'Usman Sheikh', 'Sheikh Bakery', '0333 1112233'),
        ('${OWNER}', 'Hira Qureshi', 'Qureshi Cosmetics', '+92 345 4443322')
      returning id, name
    )
    insert into projects (owner_id, client_id, stage, total_price)
    select '${OWNER}', id, case name when 'Usman Sheikh' then 'refused' when 'Sana Malik' then 'completed' else 'in_production' end::project_stage,
      case name when 'Bilal Ahmed' then 40000 when 'Sana Malik' then 12500 end
    from c`)

/** Layout rules from PLAN 6.11, on whatever is showing. */
async function layout(page, width, tag, where) {
  const laptop = width >= 1024
  check(`${tag} ${where}: no sideways scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  if (width >= 1280) {
    const content = await page.evaluate(() => document.querySelector('main > div').getBoundingClientRect().width)
    check(`${tag} ${where}: content is at least 1000px wide (${Math.round(content)})`, content >= 999.5)
    // Sidebar 200, padding 40 a side, frame capped at 1200 (1320 from 1440).
    const frame = Math.min(width - 200, width >= 1440 ? 1320 : 1200) - 80
    check(`${tag} ${where}: content fills the frame (${Math.round(content)} of ${frame})`, Math.abs(content - frame) <= 1)
  }
  if (width >= 1600) {
    const [left, right] = await page.evaluate(() => {
      const box = document.querySelector('main').getBoundingClientRect()
      return [box.left - 200, document.documentElement.clientWidth - box.right]
    })
    check(`${tag} ${where}: frame is centred (${Math.round(left)} and ${Math.round(right)})`, Math.abs(left - right) <= 1)
  }
  if (laptop) {
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('label, legend')].filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent),
    )
    check(`${tag} ${where}: no form label under 13px ${small.join(', ')}`, small.length === 0)
  }
}

async function flows(scheme, width) {
  const height = { 360: 780, 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1000 }[width]
  const laptop = width >= 1024
  const mock = await createMock()
  const page = await open({ width, height, scheme, mock })
  const tag = `${width} ${scheme}:`
  const snap = (name, full) => shot(page, `${name}-${width}-${scheme}`, full)
  const button = (name, exact = true) => page.getByRole('button', { name, exact })
  const dialog = (name) => page.getByRole('dialog', { name, exact: true })
  const field = (name) => page.getByRole('textbox', { name, exact: true })
  const region = (name) => page.getByRole('region', { name })
  const confirm = (name) => page.getByRole('alertdialog', { name })
  const value = async (sql) => (await mock.db.query(sql)).rows[0]
  const pick = async (combo, option) => {
    await page.getByRole('combobox', { name: combo }).click()
    await page.getByRole('option', { name: option, exact: typeof option === 'string' }).click()
  }
  const date = async (name, shortcut) => {
    await button(name).click()
    await button(shortcut).click()
  }
  const menu = async (trigger, item) => {
    await button(trigger).click()
    await page.getByRole('menuitem', { name: item }).click()
  }
  const nav = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  const checkbox = () => page.getByRole('checkbox', { name: 'Same duration and price for every ad' })
  const overlayWidth = async (name) => {
    await page.waitForTimeout(300)
    const box = await dialog(name).boundingBox()
    if (laptop) check(`${tag} ${name}: drawer is at least 560px wide (${Math.round(box.width)})`, box.width >= 559.5 && Math.round(box.x + box.width) === width)
    else if (width >= 768) check(`${tag} ${name}: drawer on tablet`, Math.round(box.x + box.width) === width && box.width >= 500)
    else check(`${tag} ${name}: bottom sheet on phone`, Math.round(box.width) === width && Math.round(box.y + box.height) === height)
  }

  try {
    // ---- sign in
    await page.goto(`${app}/reports`)
    await page.waitForURL('**/sign-in')
    await button('Sign in').click()
    check(`${tag} empty sign-in form shows both errors`, (await page.getByRole('alert').count()) === 2)
    await field('Email').fill(EMAIL)
    await page.getByLabel('Password').fill('wrong')
    await button('Sign in').click()
    check(`${tag} wrong password is explained`, await appears(page.getByText('Wrong email or password.')))
    await page.getByLabel('Password').fill(PASSWORD)
    await button('Sign in').click()
    await page.waitForURL(`${app}/reports`)
    check(`${tag} sign in returns to the page asked for`, true)

    // ---- home and settings
    await nav('Home')
    check(`${tag} home invites the first project`, await appears(page.getByRole('heading', { name: 'Add your first project' })))
    await layout(page, width, tag, 'home')
    await snap('home')
    await nav('Settings')
    if (laptop) await page.getByRole('link', { name: 'Packages' }).click()
    for (const [name, count, price] of [['Starter, 2 reels', '2', '40000'], ['Growth, 5 reels', '5', '95000']]) {
      await button('Add package').first().click()
      await field('Name').fill(name)
      await field('Number of ads').fill(count)
      await field('Price').fill(price)
      if (name.startsWith('Starter')) await overlayWidth('New package')
      await button('Save').click()
      await dialog('New package').waitFor({ state: 'detached' })
    }
    check(`${tag} packages are saved`, (await value('select count(*)::int as n from packages')).n === 2)
    await layout(page, width, tag, 'settings')
    await snap('settings-packages')
    if (laptop) await page.getByRole('link', { name: 'Follow-ups' }).click()
    await page.getByRole('group', { name: 'Follow up after' }).getByRole('button', { name: 'One more' }).click()
    check(`${tag} follow-up days step to 4`, await appears(page.getByText('4 days', { exact: true })))
    if (laptop) await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('link', { name: 'Reports' }).click()
    await field('Report header name').fill('Bkodyssey Studios')
    await page.locator('#reports').getByRole('button', { name: 'Save' }).click()
    check(`${tag} report details are saved`, await appears(page.getByText('Report details saved')))

    // ---- first client, from the empty state
    await nav('Clients')
    await button('New client').click()
    await field('Name').fill('Ayesha Khan')
    await field('Business name').fill('Khan Foods')
    await field('Phone').fill('03191234567')
    await overlayWidth('New client')
    await page.keyboard.press('Escape')
    check(`${tag} Escape on a changed form asks first`, await appears(confirm('Discard changes?')))
    await confirm('Discard changes?').getByRole('button', { name: 'Keep editing' }).click()
    await button('Save').click()
    await page.waitForURL(/\/clients\/[0-9a-f-]{36}$/)
    const clientUrl = page.url()
    const clientId = clientUrl.split('/').pop()
    check(`${tag} first client opens its page`, true)

    // ---- new project, full page, uniform
    await button('New project').first().click()
    await page.waitForURL(`${app}/projects/new?client=${clientId}`)
    check(`${tag} client is pre-selected`, await appears(button('Client').filter({ hasText: 'Ayesha Khan' })))
    await field('Title').fill('Eid campaign')
    await nav('Clients')
    check(`${tag} leaving the new project page asks first`, await appears(confirm('Discard changes?')))
    await confirm('Discard changes?').getByRole('button', { name: 'Keep editing' }).click()
    await pick('Stage', 'Accepted')
    await pick('Package', /Growth/)
    check(`${tag} package fills count and total`, (await field('Number of ads').inputValue()) === '5' && (await field('Total price').inputValue()) === '95,000')
    check(`${tag} package price is explained per ad`, await appears(page.getByText('Package price Rs 95,000 for 5 ads (≈ Rs 19,000 each)')))
    await field('Price per ad').fill('20000')
    await field('Title').focus()
    check(`${tag} typing a price per ad asks first`, await appears(confirm('Replace the package price?')))
    await confirm('Replace the package price?').getByRole('button', { name: 'Keep package price' }).click()
    check(`${tag} keeping the package price clears the price per ad`, (await field('Price per ad').inputValue()) === '' && (await field('Total price').inputValue()) === '95,000')
    await field('Number of ads').fill('7')
    await pick('Package', /Starter/)
    check(`${tag} changing package asks before overwriting`, await appears(confirm('Replace your values?')))
    await confirm('Replace your values?').getByRole('button', { name: 'Cancel' }).click()
    await pick('Package', /Growth/)
    await confirm('Replace your values?').getByRole('button', { name: 'Replace' }).click()
    await button('30 seconds').click()
    await button('Reel').click()
    await button('Story').click()
    await button('Instagram').click()
    await field('Requirement').fill('Five reels for the Eid offer')
    await date('Delivery due', 'Tomorrow')
    await layout(page, width, tag, 'new project')
    // The footer is pinned: reachable without scrolling, and not behind the tab bar.
    await page.evaluate(() => scrollTo(0, 0))
    const create = await button('Create project').boundingBox()
    const floor = laptop ? height : (await page.getByRole('navigation', { name: 'Main' }).boundingBox()).y
    check(`${tag} Create project stays on screen`, create.y > 0 && create.y + create.height <= floor + 1)
    await snap('new-project', true)
    await button('Create project').click()
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/)
    check(`${tag} project page opens`, await appears(page.getByRole('heading', { name: 'Eid campaign' })))
    check(`${tag} uniform line reads in full`, await appears(page.getByText('5 ads · 30 sec each · Rs 95,000 total')))

    // ---- the client's counts, without a reload
    await nav('Clients')
    const counted = laptop ? page.getByRole('row', { name: /Ayesha Khan.*1.*Rs 95,000/ }) : page.getByText('1 active project')
    check(`${tag} client list counts the new project without a reload`, await appears(counted))
    await page.goBack()
    await appears(page.getByRole('heading', { name: 'Eid campaign' }))
    await layout(page, width, tag, 'project detail')
    await snap('project-empty', true)

    // ---- itemized
    await checkbox().click()
    const itemCount = async () => (await value('select count(*)::int as n from project_ads')).n
    check(`${tag} switching off creates a row per ad`, (await appears(page.getByRole('checkbox', { name: 'Ad 5 delivered' }))) && (await itemCount()) === 5)
    await button('Edit ads and requirement').click()
    await overlayWidth('Ads & requirement')
    const ad = (n) => dialog('Ads & requirement').getByRole('listitem', { name: `Ad ${n}`, exact: true })
    await ad(1).getByRole('textbox', { name: 'Price' }).fill('20000')
    await ad(2).getByRole('textbox', { name: 'Price' }).fill('15000')
    await ad(2).getByRole('textbox', { name: 'Duration' }).fill('90')
    await ad(2).getByRole('textbox', { name: 'Title of ad 2' }).fill('Product close-up')
    if (laptop) {
      const handle = ad(2).getByRole('button', { name: /^Reorder/ })
      await handle.scrollIntoViewIfNeeded()
      await ad(1).scrollIntoViewIfNeeded()
      const from = await handle.boundingBox()
      const to = await ad(1).boundingBox()
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
      await page.mouse.down()
      await page.mouse.move(from.x + from.width / 2, to.y + 30, { steps: 8 })
      await page.mouse.up()
      check(`${tag} dragging reorders`, (await ad(1).getByRole('textbox', { name: 'Title of ad 1' }).inputValue()) === 'Product close-up')
      await ad(1).getByRole('button', { name: /^Reorder/ }).press('ArrowDown')
    } else {
      await button('Ad 2 options').click()
      await page.getByRole('menuitem', { name: 'Move up' }).click()
      check(`${tag} the menu reorders`, (await ad(1).getByRole('textbox', { name: 'Title of ad 1' }).inputValue()) === 'Product close-up')
      await button('Ad 1 options').click()
      await page.getByRole('menuitem', { name: 'Move down' }).click()
    }
    await button('Add ad').last().click()
    await button('Ad 6 options').click()
    await page.getByRole('menuitem', { name: 'Remove' }).click()
    await confirm(/^Remove/).getByRole('button', { name: 'Remove' }).click()
    await ad(1).scrollIntoViewIfNeeded()
    await snap('drawer-ads')
    await button('Save').click()
    await dialog('Ads & requirement').waitFor({ state: 'detached' })
    await appears(page.getByText('Rs 92,000'))
    const after = await value('select total_price::float as total, ad_count from projects')
    check(`${tag} total and count follow the rows (${after.total}, ${after.ad_count})`, after.total === 92000 && after.ad_count === 5)
    check(`${tag} key figure shows the new total`, await appears(page.getByText('Rs 92,000')))
    await page.getByRole('checkbox', { name: 'Ad 1 delivered' }).click()
    check(`${tag} ticking delivered offers Undo`, await appears(page.getByText('Ad 1 delivered', { exact: true })))
    await appears(page.getByText('1 of 5 delivered'))
    check(`${tag} delivered count follows`, (await value('select ads_delivered as n from projects')).n === 1)
    await layout(page, width, tag, 'itemized')
    await snap('project-itemized', true)

    // ---- back to uniform
    await checkbox().click()
    check(`${tag} differing ads ask before switching`, await appears(confirm('Use one duration and price?')))
    await confirm('Use one duration and price?').getByRole('button', { name: 'Switch' }).click()
    await appears(page.getByText('5 ads · Rs 92,000 total'))
    const back = await value('select ads_uniform, total_price::float as total, ad_count, ads_delivered, (select count(*)::int from project_ads) as rows from projects')
    check(`${tag} switching back keeps total, count and delivered`, back.ads_uniform && back.total === 92000 && back.ad_count === 5 && back.ads_delivered === 1 && back.rows === 0)

    // ---- payment, from the drawer
    await region('Payments').getByRole('button', { name: 'Add', exact: true }).click()
    await field('Amount').fill('25000')
    await pick('Kind', 'Advance')
    await pick('Method', 'Cash')
    await field('Reference').fill('INV-001')
    await overlayWidth('Add payment')
    await layout(page, width, tag, 'payment drawer')
    await snap('drawer-payment')
    await button('Save').click()
    await dialog('Add payment').waitFor({ state: 'detached' })
    check(`${tag} balance and status come from the view`, (await appears(page.getByText('Rs 67,000'))) && (await appears(page.getByText('Advance paid'))))
    await menu('Payments options', 'Edit price')
    await field('Discount').fill('2000')
    await button('Save').click()
    check(`${tag} discount is edited from the payments menu`, await appears(page.getByText('after Rs 2,000 discount')))

    // ---- script, stages, revisions, notes, product
    await button('Add script').first().click()
    await field('Script text').fill('Open on the storefront.\nShow the sweets.')
    await page.locator('input[type=file]').setInputFiles({ name: 'eid script.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') })
    await date('Sent date', 'Today')
    await button('Save').click()
    await dialog('Add script').waitFor({ state: 'detached' })
    check(`${tag} the file is stored`, mock.files.size === 1)
    await menu('Stage: Accepted. Change stage', 'Refused')
    await field('Reason').fill('Budget moved')
    await button('Mark refused').click()
    check(`${tag} refused shows as ended`, await appears(page.getByText('Refused. This job has ended.')))
    await menu('Stage: Refused. Change stage', 'In production')
    await appears(button('Stage: In production. Change stage'))
    await button('Add revision').first().click()
    await field('Details').fill('Shorten the intro')
    await button('Save').click()
    await dialog('Add revision').waitFor({ state: 'detached' })
    await button('Mark done').click()
    check(`${tag} revision is done, with Undo`, await appears(page.getByText('Revision done', { exact: true })))
    await field('Project notes').fill('Shoot at the Gulberg branch')
    check(`${tag} notes autosave`, await appears(page.getByText('Saved', { exact: true })))
    await button("Edit client's product").click()
    await page.getByRole('radio', { name: 'Received' }).click()
    await button('Save').click()
    await dialog("Client's product").waitFor({ state: 'detached' })
    await page.getByRole('group', { name: 'Ads delivered' }).getByRole('button', { name: 'One more' }).click()
    check(`${tag} stepper works in uniform mode`, await appears(page.getByText('2 of 5 delivered')))
    await snap('project-uniform', true)
    await layout(page, width, tag, 'filled project')
    if (!laptop) {
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
      const [last, bar] = await page.evaluate(() => [
        [...document.querySelectorAll('main section')].at(-1).getBoundingClientRect().bottom,
        document.querySelector('nav[aria-label="Main"]').getBoundingClientRect().top,
      ])
      check(`${tag} the last card clears the tab bar`, last <= bar)
    }

    // ---- offline
    await page.context().setOffline(true)
    check(`${tag} offline banner shows`, await appears(page.getByText("You're offline. Changes won't save")))
    await region('Payments').getByRole('button', { name: 'Add', exact: true }).click()
    check(`${tag} saving is off while offline`, await button('Save').isDisabled())
    await button('Cancel').click()
    await page.context().setOffline(false)

    // ---- client detail
    await page.goto(clientUrl)
    await appears(page.getByText('Eid campaign'))
    await layout(page, width, tag, 'client detail')
    await snap('client-detail', true)
    // Arrive by an in-app link, so Back stays inside the app.
    await nav('Clients')
    await page.getByRole('link', { name: /Ayesha Khan/ }).first().click()
    await page.waitForURL(clientUrl)
    await button('Edit notes').click()
    await field('Notes').fill('Prefers WhatsApp')
    await page.goBack()
    check(`${tag} back button with unsaved changes asks first`, await appears(confirm('Discard changes?')))
    await confirm('Discard changes?').getByRole('button', { name: 'Keep editing' }).click()
    await button('Save').click()
    check(`${tag} client notes are saved`, await appears(page.getByText('Prefers WhatsApp')))

    // ---- delete project
    await page.getByText('Eid campaign').click()
    await page.waitForURL(/\/projects\//)
    await menu('Project actions', 'Delete project')
    check(`${tag} delete confirm states the counts`, await appears(page.getByText('This also deletes 1 script, 1 payment, 1 revision and 1 file.')))
    await page.waitForTimeout(300)
    const confirmBox = await confirm('Delete this project?').boundingBox()
    if (laptop) check(`${tag} confirms are 440px (${Math.round(confirmBox.width)})`, Math.round(confirmBox.width) === 440)
    await confirm('Delete this project?').getByRole('button', { name: 'Delete' }).click()
    await page.waitForURL(clientUrl)
    check(`${tag} project and its file are gone`, mock.files.size === 0 && (await value('select count(*)::int as n from projects')).n === 0)

    // ---- an itemized project created from the page
    await page.goto(`${app}/projects/new?client=${clientId}`)
    await field('Title').fill('Winter offer')
    await field('Number of ads').fill('3')
    await field('Total price').fill('100')
    await checkbox().click()
    check(`${tag} new page splits the total`, (await page.getByRole('listitem', { name: 'Ad 3', exact: true }).getByRole('textbox', { name: 'Price' }).inputValue()) === '33.34')
    await button('Create project').click()
    await page.waitForURL(/\/projects\/[0-9a-f-]{36}$/)
    await appears(page.getByRole('checkbox', { name: 'Ad 3 delivered' }))
    const made = await value('select total_price::float as total, ad_count, ads_uniform from projects')
    check(`${tag} itemized project is created with its rows`, made.total === 100 && made.ad_count === 3 && !made.ads_uniform && (await itemCount()) === 3)

    // ---- list, search, filters
    await addClients(mock)
    await page.goto(`${app}/clients`)
    await appears(page.getByText('Bilal Ahmed'))
    await layout(page, width, tag, 'clients list')
    await snap('clients-list')
    const chips = page.getByRole('group', { name: 'Filter clients' })
    check(`${tag} chips carry counts`, (await chips.innerText()).replace(/\s+/g, ' ') === 'Active 3 Has balance 2 Refused 1 All 5')
    if (laptop) {
      await page.getByRole('row', { name: /Bilal Ahmed/ }).hover()
      await button('More for Bilal Ahmed').click()
      await page.getByRole('menuitem', { name: 'Edit client' }).click()
      check(`${tag} row menu opens the client drawer in place`, (await appears(dialog('Edit client'))) && page.url().endsWith('/clients'))
      await button('Cancel').click()
    }
    const search = page.getByRole('searchbox')
    await search.fill('+92 300 555')
    await page.waitForURL(/q=/)
    await page.getByText('Ayesha Khan').waitFor({ state: 'detached' })
    check(`${tag} phone search ignores +92 and spacing`, await appears(page.getByText('Bilal Ahmed')))
    await search.fill('zzz')
    check(`${tag} no results says so`, await appears(page.getByText('No clients match "zzz"')))
    await button('Clear search').last().click()

    // ---- delete client, theme, sign out
    await page.goto(clientUrl)
    await menu('Client actions', 'Delete client')
    check(`${tag} client delete states the counts`, await appears(page.getByText('This also deletes 1 project, 0 payments and 0 files.')))
    await confirm(/^Delete Ayesha/).getByRole('button', { name: 'Delete' }).click()
    await page.waitForURL(`${app}/clients`)
    check(`${tag} client is deleted`, (await value("select count(*)::int as n from clients where name = 'Ayesha Khan'")).n === 0)
    await nav('Settings')
    await page.getByRole('radio', { name: scheme === 'light' ? 'Dark' : 'Light' }).click()
    await page.reload()
    check(`${tag} chosen theme survives a reload`, (await page.locator('html').getAttribute('data-theme')) !== scheme)
    if (laptop) await page.getByRole('link', { name: 'Account' }).click()
    await button('Sign out').click()
    await page.waitForURL('**/sign-in')
    check(`${tag} sign out returns to /sign-in`, true)
    check(`${tag} the mock understood every request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    const file = join(tmpdir(), `bk-fail-${width}-${scheme}.png`)
    await page.screenshot({ path: file })
    console.log(`     failure screenshot: ${file}`)
  }
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await page.context().close()
  await mock.db.close()
}

const only = process.argv[2] // e.g. "1280 light"
const widths = [360, 390, 768, 1280, 1440, 1920]
// A third argument runs one flow only, e.g. "360 light android".
const part = process.argv[3]
const run = (name) => !part || part === name
for (const scheme of ['light', 'dark']) {
  const chosen = widths.filter((w) => !only || only === `${w} ${scheme}`)
  if (run('crud')) await Promise.all(chosen.map((w) => flows(scheme, w)))
  if (run('reminders')) await Promise.all(chosen.map((width) => remindersFlow({ open, check, shot, layout, appears, app, scheme, width })))
  if (run('export')) await Promise.all(chosen.map((width) => exportFlow({ open, check, shot, layout, appears, app, scheme, width })))
  if (run('invoices')) for (const width of chosen) await invoiceFlow({ open, check, layout, appears, app, scheme, width })
  if (run('android')) for (const width of chosen) await androidFlow({ open, check, layout, appears, app, scheme, width })
  if (run('states')) for (const width of chosen) await stage5Flow({ open, browser, check, shot, layout, appears, app, scheme, width, problems, mockRoute: SUPABASE, deploy })
}

// dist must not contain the dev page.
const bundle = (await readdir(join(outDir, 'assets'))).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(outDir, 'assets', f), 'utf8')).join('')
check('production bundle has no /dev/ui page', !bundle.includes('/dev/ui') && !bundle.includes('TV commercial'))
check('production bundle has no service-role key', !/service_role|sb_secret_/.test(bundle))
const worker = readFileSync(join(outDir, 'sw.js'), 'utf8')
check('the service worker does not precache export libraries or fonts', !/assets\/(pdf|xlsx|jspdf|html2canvas|purify|index\.es|report-logo|Archivo-)/.test(worker))
check('the service worker precaches the app fonts', (worker.match(/assets\/archivo-[^"']*\.woff2/g) ?? []).length === 3)

if (!only) {
  // build() set NODE_ENV=production in this process, which would hide the dev-only route.
  process.env.NODE_ENV = 'development'
  const dev = await createServer({ logLevel: 'error', server: { port: 4320, host: '127.0.0.1' } })
  await dev.listen()
  for (const width of widths) {
    const page = await open({ width, height: 900, mock: await createMock() })
    await page.goto('http://127.0.0.1:4320/dev/ui')
    await page.getByRole('heading', { name: 'Components' }).waitFor({ timeout: 90_000 })
    for (const [section, to] of [['Stage 5', out + '/dev-ui-stage-5'], ['Stage 5.5', 'docs/screenshots/stage-5.5/dev-ui-install'], ['Stage 6', 'docs/screenshots/stage-6/dev-ui']]) {
      await page.locator(`[id="${section}"]`).screenshot({ path: `${to}-${width}.png`, animations: 'disabled' })
    }
    if (width === 1440) {
      for (const theme of ['light', 'dark']) {
        const panel = page.locator(`#Overlays [data-theme="${theme}"]`)
        for (const name of ['Open dialog', 'Open bottom sheet', 'Open confirm', 'Open popover', 'Row actions']) {
          await panel.getByRole('button', { name, exact: true }).first().click()
          await page.waitForTimeout(250)
          check(`${theme}: ${name} opens inside its theme`, (await panel.locator('[role="dialog"], [role="alertdialog"], [role="menu"]').count()) > 0)
          await page.keyboard.press('Escape')
          await page.waitForTimeout(150)
        }
        const narrow = page.locator(`#Choosing [data-theme="${theme}"]`).getByRole('radiogroup', { name: 'Product status' })
        const fits = await narrow.getByRole('radio').evaluateAll((all) => all.every((e) => e.scrollWidth <= e.clientWidth))
        check(`${theme}: segmented control fits at 160px`, fits)
      }
      const forbidden = await page.evaluate(() => ({
        select: [...document.querySelectorAll('select')].filter((e) => e.getAttribute('aria-hidden') !== 'true').length,
        date: document.querySelectorAll('input[type=date], input[type=datetime-local], input[type=month]').length,
        file: [...document.querySelectorAll('input[type=file]')].filter((e) => e.offsetParent !== null).length,
      }))
      check('no visible native select, date or file input', forbidden.select + forbidden.date + forbidden.file === 0)
    }
    await page.context().close()
  }
  await dev.close()
}

check('no console errors or CSP violations', problems.length === 0)
if (problems.length) console.log([...new Set(problems)].join('\n').slice(0, 4000))

await browser.close()
server.close()
const failed = results.filter(([, ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
