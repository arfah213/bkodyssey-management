// Stage 6: invoices. Run by verify.mjs at each width and theme. All payment details
// typed here are made up.
import { mkdirSync, readFileSync } from 'node:fs'
import ExcelJS from 'exceljs'
import { createMock, EMAIL, PASSWORD } from './mock-supabase.mjs'
import { seed } from './verify-stage3.mjs'
import { heights } from './verify-stage55.mjs'

const out = 'docs/screenshots/stage-6'

export async function invoiceFlow({ open, check, layout, appears, app, scheme, width }) {
  mkdirSync(out, { recursive: true })
  const height = heights[width]
  const laptop = width >= 1024
  const tag = `${width} ${scheme}:`
  const mock = await createMock()
  await seed(mock)
  const one = async (sql) => (await mock.db.query(sql)).rows[0]
  await mock.db.exec(`update projects set total_price = 50000, ad_count = 10 where title = 'Week Co job'`)
  const accepted = await one("select id, client_id from projects where title = 'Week Co job'")
  const early = await one("select id, client_id from projects where title = 'Follow Old job'")

  let page
  const snap = async (name, full = true) => {
    await page.evaluate(() => document.fonts.ready)
    if (full) await page.evaluate(() => scrollTo(0, 0))
    await page.waitForTimeout(350)
    await page.screenshot({ path: `${out}/${name}-${width}-${scheme}.png`, animations: 'disabled', fullPage: full, style: `.toast-viewport { visibility: hidden !important; }${full ? " nav[aria-label='Main'].fixed, button[aria-label='New'].fixed { display: none !important; }" : ''}` })
  }
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const field = (name) => page.getByRole('textbox', { name, exact: true }).first()
  const nav = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  const toSection = async (name) => {
    await nav('Settings')
    if (laptop) await page.getByRole('navigation', { name: 'Settings sections' }).getByRole('link', { name }).click()
  }
  const preview = () => page.getByRole('img', { name: /^Preview of invoice/ }).first()
  const numberPattern = /^BKO-\d{6}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/

  try {
    page = await open({ width, height, scheme, mock })
    await page.goto(`${app}/sign-in`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await button('Sign in').click()
    await page.waitForURL(`${app}/`)
    await page.getByText('Deliveries today').waitFor()

    // ---- getting there, and the empty list
    if (laptop) await nav('Invoices')
    else {
      await nav('Reports')
      await page.getByRole('radio', { name: 'Invoices' }).click()
    }
    await page.waitForURL(`${app}/invoices`)
    check(`${tag} the list starts empty`, await appears(page.getByRole('heading', { name: 'No invoices yet' })))
    check(`${tag} the right place is lit`, (await page.getByRole('navigation', { name: 'Main' }).locator('[aria-current="page"]').innerText()) === (laptop ? 'Invoices' : 'Reports'))
    await snap('list-empty')

    // ---- Settings → Invoice defaults
    await toSection('Invoice defaults')
    check(`${tag} defaults arrive filled, payment details empty`, (await field('Brand name').inputValue()) === 'BK ODYSSEY' && (await field('Payment method').inputValue()) === '')
    await field('Payment method').fill('Easypaisa')
    await field('Account name').fill('Test Account')
    await field('Account number').fill('03000000000')
    await page.locator('#invoices').getByRole('button', { name: 'Save', exact: true }).click()
    check(`${tag} the defaults are saved`, await appears(page.getByText('Invoice defaults saved')))
    await layout(page, width, tag, 'invoice defaults')
    await snap('settings-defaults')

    // ---- before the deal is accepted
    await page.goto(`${app}/projects/${early.id}`)
    check(`${tag} before accepted: Create invoice is off, with the reason in words`, (await appears(page.getByText('Invoices can be made once the deal is accepted.'))) && (await button('Create invoice').isDisabled()))

    // ---- from a project
    await page.goto(`${app}/projects/${accepted.id}`)
    await button('Create invoice').click()
    await page.waitForURL(`${app}/invoices/new?project=${accepted.id}`)
    await page.waitForFunction(() => [...document.querySelectorAll('input')].some((i) => i.value === 'Professional Video Production Package'))
    check(
      `${tag} the project fills the form`,
      (await field('Bill to').inputValue()) === 'Week Co' && (await field('Qty').inputValue()) === '10',
    )
    check(`${tag} and the saved payment details`, (await field('Account name').inputValue()) === 'Test Account')
    if (laptop) check(`${tag} the preview sits beside the form`, await appears(preview()))
    else {
      await button('Preview').click()
      check(`${tag} Preview opens a full-screen sheet`, (await appears(preview())) && (await page.getByRole('dialog').boundingBox()).height >= height - 2)
      await snap('preview-sheet', false)
      await page.waitForTimeout(250)
      await page.goBack()
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      check(`${tag} Back closes the preview and stays`, page.url().includes('/invoices/new'))
    }
    await layout(page, width, tag, 'new invoice')
    await snap('new-from-project')
    await button('Create invoice').click()
    await page.waitForURL(/\/invoices\/[0-9a-f-]{36}$/)
    const first = await one('select number, total, project_id from invoice_overview')
    check(`${tag} the invoice is saved with its number (${first.number})`, numberPattern.test(first.number) && Number(first.total) === 50000 && first.project_id === accepted.id)
    check(`${tag} the page shows the number`, await appears(page.getByRole('heading', { name: first.number })))
    await layout(page, width, tag, 'invoice detail')
    await snap('detail')
    const invoiceUrl = page.url()
    await button('Create PDF').click()
    await button('Download').waitFor()
    const [file] = await Promise.all([page.waitForEvent('download'), button('Download').click()])
    check(`${tag} the PDF is named like the owner's (${file.suggestedFilename()})`, /^BK_Odyssey_Invoice_10_Videos_50000_\d{8}\.pdf$/.test(file.suggestedFilename()))
    check(`${tag} and is a PDF`, readFileSync(await file.path()).subarray(0, 4).toString() === '%PDF')

    // ---- the project's card, and the payment reference
    await page.goto(`${app}/projects/${accepted.id}`)
    check(`${tag} the project lists its invoice`, await appears(page.getByRole('link', { name: new RegExp(first.number) })))
    await page.getByRole('link', { name: new RegExp(first.number) }).scrollIntoViewIfNeeded()
    await snap('project-card', false)
    await page.getByRole('region', { name: 'Payments' }).getByRole('button', { name: 'Add', exact: true }).click()
    await button(`Invoice ${first.number}`).click()
    check(`${tag} the chip fills the payment reference`, (await field('Reference').inputValue()) === first.number)
    await button('Cancel').click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Discard' }).click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })

    // ---- editing keeps the number
    await page.goto(invoiceUrl)
    await button('Edit').click()
    await page.waitForURL(/\/edit$/)
    await button('Add item').click()
    await field('Description').waitFor()
    await page.getByRole('textbox', { name: 'Description' }).nth(1).fill('Extra cut')
    await page.getByRole('textbox', { name: 'Rate' }).nth(1).fill('2000')
    check(`${tag} a different total is noted, not refused`, await appears(page.getByText('Project total is Rs 50,000')))
    await page.waitForTimeout(250)
    await page.goBack()
    await page.waitForTimeout(250)
    check(`${tag} Back with changes asks first`, await appears(page.getByRole('alertdialog', { name: 'Discard changes?' })))
    await page.getByRole('alertdialog').getByRole('button', { name: 'Keep editing' }).click()
    await button('Save invoice').click()
    await page.waitForURL(invoiceUrl)
    const edited = await one('select number, total::float as total, item_count from invoice_overview')
    check(`${tag} editing keeps the number (${edited.number})`, edited.number === first.number && edited.total === 52000 && edited.item_count === 2)

    // ---- voiding
    await button('Void').click()
    check(`${tag} the confirm names the invoice`, await appears(page.getByRole('alertdialog', { name: `Void invoice ${first.number}?` })))
    await page.waitForTimeout(250)
    await page.goBack()
    await page.waitForTimeout(250)
    check(`${tag} Back cancels the confirm`, (await page.getByRole('alertdialog').count()) === 0 && page.url() === invoiceUrl)
    await button('Void').click()
    await button('Void invoice').click()
    check(`${tag} it is marked void`, await appears(page.getByText('Void', { exact: true })))
    check(`${tag} a void invoice can't be edited`, (await page.getByRole('button', { name: 'Edit', exact: true }).count()) === 0)
    await snap('detail-void')

    // ---- blank, with the checks
    await page.goto(`${app}/invoices`)
    if (laptop) await button('New invoice').click()
    else {
      await button('New').click()
      await page.getByRole('menuitem', { name: 'New invoice' }).click()
    }
    await page.waitForURL(`${app}/invoices/new`)
    await page.getByRole('combobox', { name: 'Client' }).or(button('Client')).first().click()
    await page.getByRole('option', { name: /Follow Old/ }).click()
    const notYet = page.getByRole('radio', { name: /Follow Old job/ })
    check(`${tag} a project before accepted is listed but off`, (await appears(notYet)) && (await notYet.isDisabled()) && (await appears(page.getByText('Available once the deal is accepted'))))
    await page.getByRole('radio', { name: 'Blank' }).click()
    await button('Create invoice').click()
    check(`${tag} an empty invoice is explained`, await appears(page.getByText('Say who the invoice is for')))
    await field('Bill to').fill('Walk-in client')
    await field('Description').fill('One reel')
    await field('Rate').fill('1500')
    await layout(page, width, tag, 'blank invoice')
    await snap('new-blank')
    await button('Create invoice').click()
    await page.waitForURL(/\/invoices\/[0-9a-f-]{36}$/)
    const blank = await one("select client_id, project_id, total::float as total from invoice_overview where bill_to = 'Walk-in client'")
    check(`${tag} a blank invoice has no client or project`, blank.client_id === null && blank.project_id === null && blank.total === 1500)

    // ---- the list
    await page.goto(`${app}/invoices`)
    await appears(page.getByText('Walk-in client'))
    const chips = page.getByRole('group', { name: 'Filter invoices' })
    check(`${tag} chips count (${(await chips.innerText()).replace(/\s+/g, ' ')})`, (await chips.innerText()).replace(/\s+/g, ' ') === 'Issued 1 Void 1 All 2')
    await layout(page, width, tag, 'invoice list')
    await snap('list')
    await page.getByRole('searchbox').fill(first.number)
    await page.getByText('Walk-in client').waitFor({ state: 'detached' })
    check(`${tag} search by number finds it`, await appears(page.getByText(first.number).first()))

    // ---- the backup has the new tables
    await toSection('Backup')
    await button('Export everything').click()
    await button('Download').waitFor()
    const [backup] = await Promise.all([page.waitForEvent('download'), button('Download').click()])
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(readFileSync(await backup.path()))
    check(`${tag} the backup has both invoice sheets with all rows`, book.getWorksheet('invoices')?.actualRowCount === 3 && book.getWorksheet('invoice_items')?.actualRowCount === 4)
    check(`${tag} the mock understood every invoice request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} invoice flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    await page?.screenshot({ path: `${process.env.TEMP}/bk-fail-6-${width}-${scheme}.png` }).catch(() => {})
  }
  await page?.context().close().catch(() => {})
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await mock.db.close()
}
