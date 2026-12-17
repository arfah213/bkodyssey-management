// Reports and Export everything, run by verify.mjs for each width and theme.
import { readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { createMock, EMAIL, OWNER, PASSWORD } from './mock-supabase.mjs'
import { seed, TIME_ZONE } from './verify-stage3.mjs'

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date())
const LIBRARIES = /\/assets\/(pdf-|xlsx-|jspdf|html2canvas|purify|index\.es|report-logo|Archivo)/
const show = (iso) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)).replace('Sept', 'Sep')

export async function exportFlow({ open, check, shot, layout, appears, app, scheme, width }) {
  const height = { 360: 780, 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1000 }[width]
  const mock = await createMock()
  await seed(mock)
  const key = `${OWNER}/p/script.pdf`
  mock.files.set(key, { data: Buffer.alloc(2048), type: 'application/pdf' })
  await mock.db.query(`update scripts set file_path = $1, file_name = 'script.pdf'`, [key])
  const page = await open({ width, height, scheme, mock })
  const requested = []
  page.on('request', (r) => requested.push(r.url()))
  const tag = `${width} ${scheme}:`
  const snap = (name, full) => shot(page, `${name}-${width}-${scheme}`, full)
  const button = (name) => page.getByRole('button', { name, exact: true })
  const nav = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  const value = async (sql) => (await mock.db.query(sql)).rows[0]
  const download = async () => {
    const [file] = await Promise.all([page.waitForEvent('download'), button('Download').click()])
    return { name: file.suggestedFilename(), data: readFileSync(await file.path()) }
  }
  const workbook = async (data) => {
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(data)
    return book
  }
  const sharing = (supported) =>
    page.evaluate((ok) => {
      Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: () => ok })
      Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => void (window.shared = d.files.map((f) => f.name)) })
    }, supported)

  try {
    await page.goto(`${app}/sign-in`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await button('Sign in').click()
    await page.waitForURL(`${app}/`)

    // ---- Home has no backup reminder
    await appears(page.getByText('Deliveries today'))
    await page.waitForLoadState('networkidle')
    check(`${tag} Home downloads no export library`, !requested.some((u) => LIBRARIES.test(u)))
    check(`${tag} Home has no backup banner`, (await page.getByText('Back up now').count()) === 0 && (await page.getByText('No backup yet').count()) === 0)
    await layout(page, width, tag, 'home')

    // ---- Export everything
    await nav('Settings')
    if (width >= 1024) await page.getByRole('link', { name: 'Backup' }).click()
    check(`${tag} Settings says there is no backup yet`, await appears(page.getByText('Last backup: Never')))
    await sharing(false)
    await button('Export everything').click()
    const name = `Bkodyssey-Backup-${today()}.xlsx`
    check(`${tag} Export everything makes the file`, await appears(page.getByText(name)))
    check(`${tag} Share is hidden where files can't be shared`, (await button('Share').count()) === 0)
    check(`${tag} the date is recorded once the file exists`, (await value(`select (last_backup_at > now() - interval '1 minute') as fresh from app_settings`)).fresh)
    check(`${tag} Last backup updates`, await appears(page.getByText(`Last backup: ${show(today())}`)))
    const backup = await download()
    check(`${tag} backup downloads under its name`, backup.name === name)
    const book = await workbook(backup.data)
    let counted = true
    for (const table of ['clients', 'packages', 'projects', 'project_ads', 'scripts', 'payments', 'revisions', 'app_settings']) {
      const { n } = await value(`select count(*)::int as n from ${table}`)
      counted &&= book.getWorksheet(table)?.actualRowCount - 1 === n
    }
    check(`${tag} every table is in the backup with all its rows`, counted)
    check(`${tag} the Files sheet has path and size`, book.getWorksheet('Files').getCell('A2').value === key && book.getWorksheet('Files').getCell('C2').value === 2048)
    check(`${tag} the backup has a Read me`, book.worksheets[0].name === 'Read me')
    await layout(page, width, tag, 'settings backup')
    await snap('settings-backup', true)

    // ---- reports
    await nav('Reports')
    const month = today().slice(0, 7)
    const counts = async () => page.getByText(/\d+ projects? · \d+ payments? · \d+ outstanding/).first().innerText()
    check(`${tag} preview shows the row counts`, await appears(page.getByText(/· \d+ outstanding/)))
    const inMonth = (await value(`select count(*)::int as n from payments where to_char(paid_on, 'YYYY-MM') = '${month}'`)).n
    check(`${tag} This month is the default (${await counts()})`, (await counts()).includes(`${inMonth} payment`))
    const tiles = await page.locator('main').innerText()
    check(`${tag} preview shows Collected from the database`, tiles.includes('Rs 7,000'))
    const tops = await page.getByRole('radiogroup', { name: 'Range' }).getByRole('radio').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().top)))
    check(`${tag} range choices are even rows`, new Set(tops).size === (width < 640 ? 2 : 1) && tops.filter((t) => t === tops[0]).length === (width < 640 ? 2 : 4))
    await layout(page, width, tag, 'reports')
    await snap('reports-preview', true)
    for (const range of ['This week', 'Last month', 'This month']) {
      await page.getByRole('radio', { name: range }).click()
      check(`${tag} ${range} shows figures`, await appears(page.getByText(/· \d+ outstanding/)))
    }

    // ---- create, share, download
    await sharing(false)
    await button('Create report').click()
    check(`${tag} a PDF is created`, await appears(page.getByText(/^Bkodyssey-Report-.*\.pdf$/)))
    check(`${tag} no Share for the PDF either`, (await button('Share').count()) === 0)
    await layout(page, width, tag, 'report ready')
    await snap('reports-ready', true)
    const pdf = await download()
    check(`${tag} PDF name and contents (${pdf.name})`, new RegExp(`^Bkodyssey-Report-${month}-01_to_${month}-\\d\\d\\.pdf$`).test(pdf.name) && pdf.data.subarray(0, 4).toString() === '%PDF')
    await page.getByRole('radio', { name: 'Excel' }).click()
    check(`${tag} changing format clears the file`, (await button('Download').count()) === 0)
    await page.getByRole('radio', { name: 'PDF' }).click()
    check(`${tag} switching back doesn't bring it back`, (await button('Download').count()) === 0)
    await page.getByRole('radio', { name: 'Excel' }).click()
    await sharing(true)
    await button('Create report').click()
    await appears(button('Share'))
    await button('Share').click()
    const shared = await page.evaluate(() => window.shared)
    check(`${tag} Share appears where supported and gets the file`, shared?.[0].endsWith('.xlsx'))
    const xlsx = await download()
    const report = await workbook(xlsx.data)
    check(`${tag} Excel report downloads with four sheets`, xlsx.name.endsWith('.xlsx') && report.worksheets.map((s) => s.name).join() === 'Summary,Projects,Payments,Outstanding')
    await page.getByRole('radio', { name: 'Last month' }).click()
    check(`${tag} changing range clears the file`, (await button('Download').count()) === 0)

    // ---- custom range and its limits
    await page.getByRole('radio', { name: 'This month' }).click()
    await page.getByRole('radio', { name: 'Custom' }).click()
    const from = page.getByRole('button', { name: /^From/ })
    const to = page.getByRole('button', { name: /^To(\s|$)/ })
    check(`${tag} custom starts from the range on screen`, (await from.innerText()).includes(show(`${month}-01`)))
    await to.click()
    await snap('reports-custom-picker')
    await button('Clear').click()
    check(`${tag} a missing date is asked for`, (await appears(page.getByText('Choose both dates.'))) && (await button('Create report').isDisabled()))
    await from.click()
    await button('Tomorrow').click()
    await to.click()
    await button('Today').click()
    check(`${tag} the end can't be before the start`, (await appears(page.getByText("The end date can't be before the start date."))) && (await button('Create report').isDisabled()))
    await from.click()
    for (let i = 0; i < 13; i++) await page.getByRole('button', { name: /previous month/i }).click()
    await page.getByRole('gridcell').getByText('1', { exact: true }).first().click()
    check(`${tag} more than 366 days is refused`, (await appears(page.getByText('Choose 366 days or fewer.'))) && (await button('Create report').isDisabled()))
    await layout(page, width, tag, 'custom range')
    await snap('reports-custom', true)
    await from.click()
    await button('Today').click()
    check(`${tag} a one-day range works`, (await appears(page.getByText(/· \d+ outstanding/))) && (await button('Create report').isEnabled()))

    // ---- cancel a slow one
    await page.getByRole('radio', { name: 'This month' }).click()
    await appears(page.getByText(/· \d+ outstanding/))
    const slow = async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      await route.fallback()
    }
    await page.route('**/rest/v1/rpc/period_summary', slow)
    await button('Create report').click()
    check(`${tag} Cancel appears after a second`, await appears(button('Cancel')))
    await button('Cancel').click()
    await page.waitForTimeout(2500)
    check(`${tag} a cancelled report never appears`, (await button('Download').count()) === 0 && (await button('Create report').isEnabled()))
    await page.unroute('**/rest/v1/rpc/period_summary', slow)

    // ---- an error, then Retry
    const broken = (route) => route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"message":"down"}' })
    await page.route('**/rest/v1/payments*', broken)
    await button('Create report').click()
    check(`${tag} a failure is explained with Retry`, await appears(page.getByText("Couldn't create the report. Check your connection and try again.")))
    await snap('reports-error', true)
    await page.unroute('**/rest/v1/payments*', broken)
    await button('Retry').click()
    check(`${tag} Retry creates the file`, await appears(button('Download')))

    // ---- a failed backup leaves the date alone
    await nav('Settings')
    if (width >= 1024) await page.getByRole('link', { name: 'Backup' }).click()
    const before = (await value('select last_backup_at::text as at from app_settings')).at
    await page.route('**/rest/v1/revisions*', broken)
    await button('Export everything').click()
    check(`${tag} a failed backup is explained`, await appears(page.getByText("Couldn't create the backup.", { exact: false })))
    check(`${tag} a failed backup doesn't move Last backup`, (await value('select last_backup_at::text as at from app_settings')).at === before)
    await page.unroute('**/rest/v1/revisions*', broken)

    // ---- the stage 4 fixes on phone
    if (width === 390) {
      await nav('Reminders')
      await appears(page.locator('main li[aria-label]'))
      await snap('reminder-rows')
      await nav('Home')
      await appears(page.getByText('Deliveries today'))
      await snap('today-card')
      const size = await page.getByText('Deliveries today').locator('..').locator('span').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
      check(`${tag} Today counts are 32px on phone (${size})`, size === 32)
    }
    if (width >= 1280) {
      await nav('Home')
      await appears(page.getByText('Deliveries today'))
      const size = await page.getByText('Deliveries today').locator('..').locator('span').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
      check(`${tag} Today counts are 40 to 48px on laptop (${size})`, size >= 40 && size <= 48)
    }
    check(`${tag} the mock understood every export request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} export flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    await page.screenshot({ path: `${process.env.TEMP}/bk-fail-export-${width}-${scheme}.png` })
  }
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await page.context().close()
  await mock.db.close()
}
