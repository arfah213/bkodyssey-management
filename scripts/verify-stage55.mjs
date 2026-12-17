// Stage 5.5 (Android): the Back button, the keyboard, 130% text, sharing and installing.
// Run by verify.mjs at each width and theme.
import { mkdirSync } from 'node:fs'
import { createMock, EMAIL, OWNER, PASSWORD } from './mock-supabase.mjs'
import { seed } from './verify-stage3.mjs'

const out = 'docs/screenshots/stage-5.5'
export const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
export const heights = { 360: 780, 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1000 }
const STANDALONE = "Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true })"

/** Android's "largest font" setting enlarges text, not boxes. */
const enlarge = () => {
  const all = [...document.querySelectorAll('body, body *')].filter((e) => e instanceof HTMLElement)
  const sizes = all.map((e) => [parseFloat(getComputedStyle(e).fontSize), parseFloat(getComputedStyle(e).lineHeight)])
  all.forEach((e, i) => {
    e.style.fontSize = `${sizes[i][0] * 1.3}px`
    if (sizes[i][1]) e.style.lineHeight = `${sizes[i][1] * 1.3}px`
  })
}

export async function androidFlow({ open, check, layout, appears, app, scheme, width }) {
  mkdirSync(out, { recursive: true })
  const height = heights[width]
  const phone = width < 768
  const laptop = width >= 1024
  const tag = `${width} ${scheme}:`
  const mock = await createMock()
  await seed(mock)
  await mock.db.exec(`
    insert into clients (owner_id, name, business_name, phone)
    select '${OWNER}', 'Client number ' || n, 'Business ' || n, '0300 1112233' from generate_series(1, 30) n;
    insert into clients (owner_id, name, business_name, phone) values ('${OWNER}', 'Abdul Rehman Muhammad Ibrahim Siddiqui Qureshi', 'The Northern Frontier Trading and Production Company', '0300 4445566');`)
  const { id: projectId, client_id: clientId } = (await mock.db.query("select id, client_id from projects where title = 'Week Co job'")).rows[0]
  const clientPath = `/clients/${clientId}`

  let page
  const snap = async (name, full) => {
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(350)
    await page.screenshot({ path: `${out}/${name}-${width}-${scheme}.png`, animations: 'disabled', fullPage: full, style: '.toast-viewport { visibility: hidden !important; }' })
  }
  const dialogs = []
  const start = async (options = {}) => {
    page = await open({ width, height, scheme, mock, ...options })
    // The browser's own "Leave site?" must never appear.
    page.on('dialog', (d) => {
      dialogs.push(d.type())
      void d.accept()
    })
    await page.goto('about:blank')
    await page.goto(`${app}/sign-in`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(`${app}/`)
    await page.getByText('Deliveries today').waitFor()
  }
  const button = (name) => page.getByRole('button', { name, exact: true }).first()
  const nav = (name) => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  const overlays = () => page.locator('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')
  const count = () => overlays().count()
  const depth = () => page.evaluate(() => history.state?.bkDepth ?? 0)
  const path = () => new URL(page.url()).pathname
  // Long enough for the overlay and then its history entry to settle.
  const settle = () => page.waitForTimeout(250)
  const back = async () => {
    await page.goBack()
    await settle()
  }
  const toClient = async () => {
    await nav('Clients')
    await page.getByRole('link', { name: /Week Co/ }).first().click()
    await page.getByRole('heading', { name: 'Week Co' }).first().waitFor()
  }

  try {
    await start()

    // ---- Home: nothing is trapped
    if (phone) {
      await button('New').click()
      await settle()
      await back()
      check(`${tag} Back closes the New menu and stays on Home`, (await count()) === 0 && path() === '/')
      await page.goBack()
      check(`${tag} Back on Home then leaves the app (${page.url()})`, page.url() === 'about:blank')
      await page.goForward()
      await page.getByText('Deliveries today').waitFor()
    }

    // ---- an overlay closes first, however it was closed leaves no ghost
    await toClient()
    const opener = () => button('Edit notes')
    await opener().click()
    await settle()
    check(`${tag} an open drawer has its own history entry`, (await depth()) === 1)
    await back()
    check(`${tag} Back closes the drawer and stays`, (await count()) === 0 && path() === clientPath && (await depth()) === 0)
    const ways = [
      ['Cancel', () => button('Cancel').click()],
      ['X', () => button('Close').click()],
      ['Esc', () => page.keyboard.press('Escape')],
      ['tapping outside', () => page.mouse.click(10, 60)],
      ['saving', () => button('Save').click()],
    ]
    for (const [way, close] of ways) {
      await opener().click()
      await settle()
      await close()
      await overlays().first().waitFor({ state: 'detached' })
      await settle()
      check(`${tag} closing by ${way} removes its entry`, (await depth()) === 0 && path() === clientPath)
    }
    await back()
    check(`${tag} then one Back goes to the previous page (${path()})`, path() === '/clients')

    // ---- menus, confirms, pickers, nested
    await toClient()
    await button('Client actions').click()
    await settle()
    await back()
    check(`${tag} Back closes a menu`, (await count()) === 0 && path() === clientPath)
    await button('Client actions').click()
    await page.getByRole('menuitem', { name: 'Delete client' }).click()
    await settle()
    check(`${tag} a confirm opened from a menu has one entry`, (await depth()) === 1)
    await back()
    check(`${tag} Back cancels a confirm`, (await count()) === 0 && path() === clientPath && (await depth()) === 0)

    await page.goto(`${app}/projects/${projectId}`)
    await button('Edit schedule').click()
    await settle()
    await page.getByRole('button', { name: /^Delivery due/ }).click()
    await settle()
    check(`${tag} a picker inside a drawer adds a second entry`, (await depth()) === 2)
    await back()
    check(`${tag} Back closes the picker only`, (await page.getByRole('grid').count()) === 0 && (await appears(page.getByRole('dialog', { name: 'Schedule' }))) && (await depth()) === 1)
    await back()
    check(`${tag} and the next closes the drawer`, (await count()) === 0 && (await depth()) === 0 && path() === `/projects/${projectId}`)
    await page.getByRole('button', { name: /^Stage:/ }).click()
    await settle()
    await back()
    check(`${tag} Back closes the stage list`, (await count()) === 0 && path() === `/projects/${projectId}`)

    // ---- unsaved typing
    await toClient()
    const notes = () => page.getByRole('textbox', { name: 'Notes', exact: true })
    const ask = () => page.getByRole('alertdialog', { name: 'Discard changes?' })
    await opener().click()
    await notes().fill('Half typed')
    await back()
    check(`${tag} Back with typing asks to discard`, (await appears(ask())) && (await depth()) === 2)
    await snap('discard-changes')
    await ask().getByRole('button', { name: 'Keep editing' }).click()
    await settle()
    check(`${tag} Keep editing keeps the text`, (await notes().inputValue()) === 'Half typed' && (await depth()) === 1)
    await back()
    await ask().waitFor()
    await back()
    check(`${tag} Back on that question keeps editing`, (await ask().count()) === 0 && (await notes().inputValue()) === 'Half typed' && (await depth()) === 1)
    await back()
    await ask().getByRole('button', { name: 'Discard' }).click()
    await overlays().first().waitFor({ state: 'detached' })
    await settle()
    check(`${tag} Discard closes both and stays`, (await depth()) === 0 && path() === clientPath)
    await back()
    check(`${tag} and the next Back leaves the page`, path() === '/clients')

    // ---- the full-page form
    await nav('Home')
    await nav('Clients')
    await page.goto(`${app}/clients`)
    await page.getByRole('link', { name: /Week Co/ }).first().click()
    await button('New project').click()
    await page.waitForURL(/\/projects\/new/)
    const title = () => page.getByRole('textbox', { name: 'Title', exact: true })
    await title().fill('Not saved yet')
    await back()
    check(`${tag} Back from a dirty new project asks in the app`, (await appears(ask())) && path() === '/projects/new')
    await ask().getByRole('button', { name: 'Keep editing' }).click()
    await settle()
    check(`${tag} and keeps the page and text`, path() === '/projects/new' && (await title().inputValue()) === 'Not saved yet' && (await depth()) === 0)
    await nav('Reminders')
    check(`${tag} an in-app link asks too`, await appears(ask()))
    await settle()
    await back()
    check(`${tag} Back on that question stays on the form`, (await ask().count()) === 0 && path() === '/projects/new' && (await title().inputValue()) === 'Not saved yet')
    await back()
    await ask().getByRole('button', { name: 'Discard' }).click()
    await page.waitForURL(`${app}${clientPath}`)
    check(`${tag} Discard goes back to the client it came from`, true)
    check(`${tag} the browser's own "Leave site?" never showed (${dialogs.join()})`, dialogs.length === 0)

    // ---- navigation from an overlay, and deleting
    await nav('Clients')
    await button('New').click()
    await page.getByRole('menuitem', { name: 'New project' }).click()
    await page.waitForURL(/\/projects\/new/)
    await settle()
    await back()
    check(`${tag} a page opened from a menu goes back in one step (${path()})`, path() === '/clients')

    // ---- scroll position
    await page.goto(`${app}/clients?filter=all&sort=name`)
    await page.getByText('Client number 1', { exact: true }).waitFor()
    await page.evaluate(() => scrollTo(0, 600))
    await page.waitForTimeout(200)
    const before = await page.evaluate(() => scrollY)
    await page.evaluate(() => {
      const row = [...document.querySelectorAll('main a[href^="/clients/"], main tr')].find((e) => e.getBoundingClientRect().top > 200)
      ;(row.querySelector?.('a') ?? row).click()
    })
    await page.waitForURL(/\/clients\/[0-9a-f-]{36}$/)
    await page.waitForTimeout(400)
    await back()
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => scrollY)
    check(`${tag} Back keeps the list's scroll position (${before} and ${after})`, before > 100 && Math.abs(after - before) <= 2)

    // ---- narrow screens and long names
    await page.goto(`${app}/clients?filter=all&q=Abdul`)
    await page.getByText('Abdul Rehman', { exact: false }).first().waitFor()
    await layout(page, width, tag, 'long client name')
    const screens = [['home', '/'], ['clients', '/clients'], ['project', `/projects/${projectId}`], ['reminders', '/reminders'], ['reports', '/reports']]
    if (width === 360) {
      for (const [name, to] of [...screens, ['client', clientPath], ['new-project', '/projects/new'], ['settings', '/settings']]) {
        await page.goto(`${app}${to}`)
        await page.waitForLoadState('networkidle')
        await layout(page, width, tag, name)
        if (screens.some(([n]) => n === name)) await snap(name, true)
      }
      // ---- the largest system font
      for (const [name, to] of [...screens, ['client', clientPath], ['settings', '/settings'], ['new-project', '/projects/new']]) {
        await page.goto(`${app}${to}`)
        await page.waitForLoadState('networkidle')
        await page.waitForTimeout(200)
        await page.evaluate(enlarge)
        const trouble = await page.evaluate(() => {
          const found = []
          if (document.documentElement.scrollWidth > innerWidth) found.push('sideways scroll')
          for (const e of document.querySelectorAll('button, main a, h1, h2, dt, dd, label')) {
            // Truncated names keep their full text for screen readers; anything else must fit.
            if (!e.offsetParent || e.closest('.truncate') || e.querySelector('.truncate') || e.matches('.truncate')) continue
            // The content itself: an enlarged tap area (::after) is not spilling text.
            const range = document.createRange()
            range.selectNodeContents(e)
            const [text, box] = [range.getBoundingClientRect(), e.getBoundingClientRect()]
            if (text.right > box.right + 1.5 || text.left < box.left - 1.5) found.push(e.textContent.slice(0, 30))
          }
          return found
        })
        check(`${tag} ${name} at 130% text: nothing spills ${trouble.join(' | ')}`, trouble.length === 0)
        if (name === 'home' || name === 'reports') await snap(`text-130-${name}`)
      }
    }

    // ---- the keyboard
    if (phone) {
      const clear = async (where, field, save) => {
        await field.focus()
        await page.setViewportSize({ width, height: 420 })
        await page.waitForTimeout(400)
        const covered = await field.evaluate((e) => {
          const box = e.getBoundingClientRect()
          const on = document.elementFromPoint(box.left + box.width / 2, Math.min(box.top + 12, innerHeight - 1))
          return box.top < 0 || box.top + 24 > innerHeight || !(on === e || e.parentElement.contains(on))
        })
        check(`${tag} keyboard open, ${where}: the focused field shows`, !covered)
        const button = await save.boundingBox()
        check(`${tag} keyboard open, ${where}: ${await save.innerText()} shows`, button.y >= 0 && button.y + button.height <= 421)
      }
      await page.goto(`${app}/clients`)
      await button('New').click()
      await page.getByRole('menuitem', { name: 'New client' }).click()
      const sheet = page.getByRole('dialog', { name: 'New client' })
      await clear('client sheet', sheet.getByRole('textbox').last(), sheet.getByRole('button', { name: 'Save' }))
      await snap('sheet-keyboard')
      await page.setViewportSize({ width, height })
      await page.goto(`${app}/projects/new`)
      await clear('new project page', page.getByRole('textbox', { name: 'Notes', exact: true }), page.getByRole('button', { name: 'Create project' }))
      await page.setViewportSize({ width, height })
    }

    // ---- an app opened on an inner page by a shortcut
    await page.context().close()
    if (phone) {
      await start({ init: STANDALONE })
      await page.goto(`${app}/reminders`)
      await page.locator('main li[aria-label]').first().waitFor()
      await back()
      check(`${tag} Back from a shortcut goes to Home (${path()})`, path() === '/')
      await page.context().close()
    }

    // ---- sharing on Android: each file decides
    if (phone) {
      await start({
        init: `${STANDALONE}; Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: (d) => d.files[0].type === 'application/pdf' }); Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async () => {} })`,
      })
      await page.goto(`${app}/reports`)
      await button('Create report').click()
      await button('Download').waitFor()
      check(`${tag} Android PDF: Share and Download`, (await page.getByRole('button', { name: 'Share' }).count()) === 1)
      await page.getByRole('radio', { name: 'Excel' }).click()
      await button('Create report').click()
      await button('Download').waitFor()
      check(`${tag} Android Excel: Download and no Share`, (await page.getByRole('button', { name: 'Share' }).count()) === 0)
      const [file] = await Promise.all([page.waitForEvent('download'), button('Download').click()])
      check(`${tag} the download keeps its name (${file.suggestedFilename()})`, /^Bkodyssey-Report-.*\.xlsx$/.test(file.suggestedFilename()))
      await page.context().close()
    }

    // ---- installing
    const card = () => page.locator('#install')
    const openInstall = async () => {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' }).click()
      if (laptop) await page.getByRole('link', { name: 'Install app' }).click()
    }
    await start()
    await nav('Settings')
    check(`${tag} the install card is left out when nothing can install`, (await page.getByText('Install app').count()) === 0)
    await snap('install-hidden', true)
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt')
      event.prompt = async () => (window.prompted = true)
      window.dispatchEvent(event)
    })
    if (laptop) await page.getByRole('link', { name: 'Install app' }).click()
    check(`${tag} the card offers to install`, await appears(button('Install Bkodyssey')))
    await card().scrollIntoViewIfNeeded()
    await snap('install-available')
    await button('Install Bkodyssey').click()
    check(`${tag} and runs the browser's prompt`, await page.evaluate(() => window.prompted === true))
    await page.context().close()
    await start({ userAgent: IPHONE })
    await openInstall()
    check(`${tag} iPhone shows the three steps`, (await appears(card().getByText('Tap "Add to Home Screen".'))) && (await card().locator('li').count()) === 3)
    await card().scrollIntoViewIfNeeded()
    await snap('install-iphone')
    await page.context().close()
    await start({ init: STANDALONE })
    await openInstall()
    check(`${tag} the installed app says Installed`, await appears(card().getByText('Installed', { exact: true })))
    await card().scrollIntoViewIfNeeded()
    await snap('install-installed')
    check(`${tag} the mock understood every Android request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} Android flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    await page?.screenshot({ path: `${process.env.TEMP}/bk-fail-55-${width}-${scheme}.png` }).catch(() => {})
  }
  await page?.context().close().catch(() => {})
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await mock.db.close()
}
