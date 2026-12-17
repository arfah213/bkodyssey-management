// Stage 5: screen states, the home-screen app, keyboard use and overlays.
// Run by verify.mjs for each width and theme, one at a time (the update check swaps the build).
import { createMock, EMAIL, PASSWORD } from './mock-supabase.mjs'
import { seed } from './verify-stage3.mjs'

const UNREACHABLE = "Can't reach the database."
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'

export async function stage5Flow({ open, check, shot, layout, appears, app, scheme, width, deploy, mockRoute }) {
  const height = { 360: 780, 390: 844, 768: 1024, 1280: 800, 1440: 900, 1920: 1000 }[width]
  const laptop = width >= 1024
  const tag = `${width} ${scheme}:`
  const mock = await createMock()
  await seed(mock)
  const ids = async (sql) => (await mock.db.query(sql)).rows[0]
  const { id: projectId, client_id: clientId } = await ids("select id, client_id from projects where title = 'Itemized Late job'")
  await mock.db.query(`update projects set total_price = 12345678 where id = $1`, [projectId])
  await mock.db.query(`insert into payments (owner_id, project_id, amount, paid_on) select owner_id, id, 12345678, current_date from projects where id = $1`, [projectId])
  await mock.db.query(`update clients set name = 'Ayesha Khan (demo)' where id = $1`, [clientId])

  const net = {}
  const session = { page: null }
  const start = async (options = {}) => {
    const page = await open({ width, height, scheme, mock, net, ...options })
    session.page = page
    await page.goto(`${app}/sign-in`)
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(`${app}/`)
    await page.getByText('Deliveries today').waitFor()
    return page
  }
  const snap = (page, name, full) => shot(page, `${name}-${width}-${scheme}`, full)
  const noSmallInputs = async (page, where) => {
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('input, textarea')]
        .filter((e) => e.offsetParent && !['checkbox', 'radio', 'file', 'hidden'].includes(e.type) && parseFloat(getComputedStyle(e).fontSize) < 16)
        .map((e) => e.name || e.getAttribute('aria-label') || e.type),
    )
    check(`${tag} ${where}: no input under 16px ${small.join(', ')}`, small.length === 0)
  }
  const labelled = async (page, where) => {
    const bare = await page.evaluate(() =>
      [...document.querySelectorAll('button, a[href]')]
        .filter((e) => e.offsetParent && !e.innerText.trim() && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.labels?.length)
        .map((e) => e.outerHTML.slice(0, 80)),
    )
    check(`${tag} ${where}: every icon button has a label ${bare.join(' ')}`, bare.length === 0)
  }
  const screens = [
    ['home', '/', 'Home'],
    ['clients', '/clients', 'Clients'],
    ['client', `/clients/${clientId}`, 'Ayesha Khan (demo)'],
    ['project', `/projects/${projectId}`, 'Itemized Late job'],
    ['new-project', '/projects/new', 'New project'],
    ['reminders', '/reminders', 'Reminders'],
    ['reports', '/reports', 'Reports'],
    ['settings', '/settings', 'Settings'],
  ]
  const settle = async (page) => {
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(250)
  }

  try {
    let page = await start()

    // ---- every screen: title, labels, inputs
    for (const [name, path, title] of screens) {
      await page.goto(`${app}${path}`)
      await settle(page)
      check(`${tag} ${name}: page title is "${await page.title()}"`, (await page.title()) === `${title} · Bkodyssey`)
      await layout(page, width, tag, name)
      await noSmallInputs(page, name)
      await labelled(page, name)
      await snap(page, `screen-${name}`, true)
      if (name === 'home' || name === 'reports' || name === 'project') {
        const spill = await page.locator('.text-fit').evaluateAll((all) => all.filter((e) => e.scrollWidth > e.parentElement.clientWidth + 1 || e.getClientRects().length > 1 || e.offsetHeight > 36).map((e) => e.textContent))
        check(`${tag} ${name}: large amounts stay on one line ${spill.join(', ')}`, spill.length === 0)
      }
      if (name === 'client') check(`${tag} initials skip the bracket`, await appears(page.getByText('AK', { exact: true })))
    }

    // ---- not found
    for (const [name, path, text] of [
      ['not-found-project', '/projects/00000000-0000-0000-0000-000000000000', "This project doesn't exist."],
      ['not-found-client', '/clients/abc', "This client doesn't exist."],
      ['not-found-page', '/nowhere', 'There is nothing at this address.'],
    ]) {
      await page.goto(`${app}${path}`)
      check(`${tag} ${name}: says so`, await appears(page.getByText(text, { exact: false })))
      check(`${tag} ${name}: links back`, (await page.locator('main a').filter({ hasText: /Back to clients|Go to Home/ }).count()) === 1)
      await snap(page, name)
    }

    // ---- loading
    for (const [name, path] of screens.filter(([n]) => n !== 'new-project')) {
      net.mode = 'slow'
      await page.goto(`${app}${path}`)
      await page.waitForTimeout(700)
      check(`${tag} ${name}: shows a skeleton while loading`, (await page.locator('[class*="animate-skeleton"]').count()) > 0)
      await snap(page, `loading-${name}`)
      net.mode = null
    }

    // ---- paused or unreachable
    await page.goto(`${app}/`)
    await settle(page)
    for (const mode of ['cut', 'paused']) {
      net.mode = mode
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Clients' }).click()
      await page.getByRole('searchbox').fill(`zz${mode}`)
      check(`${tag} ${mode}: the database message shows`, await appears(page.getByText(UNREACHABLE, { exact: false })))
      check(`${tag} ${mode}: the list offers Retry`, await appears(page.getByRole('button', { name: 'Retry' })))
      await snap(page, `unreachable-${mode}`)
      net.mode = null
      await page.getByRole('button', { name: 'Retry' }).click()
      check(`${tag} ${mode}: the message goes once it answers`, await page.getByText(UNREACHABLE, { exact: false }).waitFor({ state: 'detached' }).then(() => true, () => false))
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click()
    }
    for (const [name, path] of [['reminders', '/reminders'], ['project', `/projects/${projectId}`], ['settings', '/settings#follow-ups'], ['reports', '/reports']]) {
      net.mode = 'cut'
      await page.goto(`${app}${path}`)
      check(`${tag} ${name}: an error with Retry`, await appears(page.getByRole('button', { name: 'Retry' })))
      await snap(page, `error-${name}`)
      net.mode = null
    }

    // ---- a crash (a screen that fails to load)
    await page.route('**/assets/reminders-*.js', (route) => route.abort())
    await page.goto(`${app}/reminders`)
    check(`${tag} a crash shows a calm page with Reload`, (await appears(page.getByText('Something went wrong'))) && (await appears(page.getByRole('button', { name: 'Reload' }))))
    await snap(page, 'crash')
    await page.unroute('**/assets/reminders-*.js')

    // ---- keyboard, focus and overlays
    const overlay = page.locator('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]')
    const closes = async (name, trigger) => {
      await trigger.focus()
      await page.keyboard.press('Enter')
      if (!(await overlay.first().waitFor({ timeout: 5000 }).then(() => true, () => false))) return check(`${tag} ${name}: opens`, false)
      await page.waitForTimeout(350)
      await noSmallInputs(page, name)
      await snap(page, `open-${name}`)
      await page.keyboard.press('Escape')
      const gone = await overlay.first().waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false)
      check(`${tag} ${name}: Esc closes it`, gone)
      if (!gone) return
      await page.waitForTimeout(100)
      check(`${tag} ${name}: focus returns to its button`, await trigger.evaluate((e) => e === document.activeElement))
    }
    const button = (name) => page.getByRole('button', { name, exact: true }).first()
    await page.goto(`${app}/projects/${projectId}`)
    await settle(page)
    await closes('stage-menu', page.getByRole('button', { name: /^Stage:/ }))
    await closes('project-menu', button('Project actions'))
    await closes('ads-form', button('Edit ads and requirement'))
    await closes('payment-form', page.getByRole('region', { name: 'Payments' }).getByRole('button', { name: 'Add', exact: true }))
    await closes('script-form', button('Add script'))
    await closes('revision-form', button('Add revision'))
    await page.goto(`${app}/clients/${clientId}`)
    await settle(page)
    await closes('notes-form', button('Edit notes'))
    await closes('client-menu', button('Client actions'))
    await page.goto(`${app}/settings#packages`)
    await settle(page)
    await closes('package-form', button('Add package'))
    await page.goto(`${app}/projects/new`)
    await settle(page)
    await closes('date-picker', page.getByRole('button', { name: /Delivery due/ }))
    await closes('client-picker', page.getByRole('combobox', { name: 'Client' }).or(button('Client')).first())
    await closes('stage-select', page.getByRole('combobox', { name: 'Stage' }))

    // The focus ring, in this theme.
    await page.goto(`${app}/clients`)
    await settle(page)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle + getComputedStyle(document.activeElement.closest('[data-ring]') ?? document.body).outlineStyle)
    check(`${tag} the focus ring is visible`, ring.includes('solid'))
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: scheme })
    await page.goto(`${app}/settings#packages`)
    await settle(page)
    await button('Add package').click()
    check(`${tag} reduced motion stops drawer and sheet animation`, await page.getByRole('dialog').evaluate((e) => [e, ...e.querySelectorAll('*')].every((n) => getComputedStyle(n).animationName === 'none')))
    await page.context().close()

    // ---- a session that can't be renewed: sign in, then back to the same page
    page = await start()
    await page.goto(`${app}/reports`)
    await settle(page)
    const expire = () => page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.endsWith('-auth-token'))
      localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), expires_at: 1 }))
    })
    await expire()
    await page.reload()
    await page.waitForURL('**/sign-in')
    check(`${tag} an expired session goes to Sign in`, true)
    await snap(page, 'screen-sign-in', true)
    await noSmallInputs(page, 'sign in')
    check(`${tag} sign in: page title`, (await page.title()) === 'Sign in · Bkodyssey')
    net.mode = 'cut'
    await page.getByLabel('Email').fill(EMAIL)
    await page.getByLabel('Password').fill(PASSWORD)
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    check(`${tag} sign in explains an unreachable database`, await appears(page.getByText(UNREACHABLE, { exact: false })))
    await snap(page, 'sign-in-unreachable')
    net.mode = null
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await page.waitForURL(`${app}/reports`)
    check(`${tag} and back to the page it was on`, true)
    await page.context().close()

    // ---- the service worker: offline, caching, updates
    deploy(false)
    page = await start({ serviceWorkers: 'allow' })
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await page.getByText('Deliveries today').waitFor()
    const cached = await page.evaluate(async () => {
      const urls = []
      for (const name of await caches.keys()) for (const request of await (await caches.open(name)).keys()) urls.push(request.url)
      return urls
    })
    check(`${tag} the app shell is cached (${cached.length} files)`, cached.length > 20)
    check(`${tag} no Supabase response is cached`, !cached.some((u) => u.startsWith(mockRoute) || /\/(rest|auth|storage)\/v1/.test(u)))
    check(`${tag} /dev/ui and export libraries are not cached`, !cached.some((u) => /dev-ui|\/(pdf|xlsx|jspdf[^/]*)-|Archivo-(Regular|SemiBold)/.test(u)))
    check(`${tag} the app's fonts are cached`, cached.filter((u) => /archivo-.*\.woff2/.test(u)).length === 3)

    // Offline, after loading once: the shell still opens.
    net.mode = 'cut'
    await page.context().setOffline(true)
    await expire()
    await page.reload()
    check(`${tag} offline: the app opens and stays signed in`, await appears(page.getByRole('navigation', { name: 'Main' })))
    check(`${tag} offline: the bar shows`, await appears(page.getByText("You're offline.", { exact: false })))
    check(`${tag} offline: data shows an error with Retry`, await appears(page.getByRole('button', { name: 'Retry' })))
    check(`${tag} offline: the bar is not a modal`, (await page.getByRole('dialog').count()) === 0)
    await layout(page, width, tag, 'offline')
    await snap(page, 'offline')
    net.mode = null
    await page.context().setOffline(false)
    await page.context().close()

    // A new version, while a form holds typing.
    page = await start({ serviceWorkers: 'allow' })
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await page.goto(`${app}/clients/${clientId}`)
    await page.getByRole('button', { name: 'Edit notes' }).click()
    await page.getByRole('textbox', { name: 'Notes' }).fill('Half-typed thought')
    await page.evaluate(() => (window.marker = 'same page'))
    deploy(true)
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
    const toast = page.locator('.toast-viewport')
    check(`${tag} a new version is offered`, await appears(toast.getByText('A new version is ready.')))
    await page.waitForTimeout(1500)
    check(`${tag} nothing reloads by itself and the typing survives`, (await page.evaluate(() => window.marker)) === 'same page' && (await page.getByRole('textbox', { name: 'Notes' }).inputValue()) === 'Half-typed thought')
    await shot(page, `update-toast-${width}-${scheme}`, false, true)
    await toast.getByRole('button', { name: 'Reload' }).click()
    const ask = page.getByRole('alertdialog', { name: 'Reload and lose what you typed?' })
    check(`${tag} Reload asks first while typing is unsaved`, await appears(ask))
    await snap(page, 'update-confirm')
    await ask.getByRole('button', { name: 'Cancel' }).click()
    check(`${tag} cancelling keeps the typing`, (await page.getByRole('textbox', { name: 'Notes' }).inputValue()) === 'Half-typed thought')
    await toast.getByRole('button', { name: 'Reload' }).click()
    await Promise.all([page.waitForEvent('load'), ask.getByRole('button', { name: 'Reload' }).click()])
    check(`${tag} then Reload brings in the new version`, (await page.evaluate(() => window.marker)) === undefined)
    await page.context().close()
    deploy(false)

    // ---- the home-screen app: safe areas and sharing
    if (width < 1024) {
      page = await start({ userAgent: IPHONE, init: "Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }); Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, writable: true, value: () => true })" })
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 47, bottom: 34, left: 0, right: 0 } })
      await page.reload()
      await page.getByText('Deliveries today').waitFor()
      const padding = await page.evaluate(() => [getComputedStyle(document.querySelector('main')).paddingTop, getComputedStyle(document.querySelector('nav[aria-label="Main"]')).paddingBottom])
      check(`${tag} safe areas pad the page top and tab bar (${padding})`, padding.join() === '63px,34px')
      await snap(page, 'standalone-home')
      await page.goto(`${app}/settings`)
      await settle(page)
      await page.getByRole('button', { name: 'Add package' }).click()
      await page.waitForTimeout(350)
      const foot = await page.getByRole('dialog').getByRole('button', { name: 'Save' }).boundingBox()
      check(`${tag} the sheet's Save clears the home indicator`, foot.y + foot.height <= height - 34)
      await snap(page, 'standalone-sheet')
      await page.keyboard.press('Escape')
      await page.goto(`${app}/reports`)
      await settle(page)
      await page.getByRole('button', { name: 'Create report' }).click()
      await page.getByRole('button', { name: 'Share' }).waitFor()
      check(`${tag} the home-screen app offers Share only`, (await page.getByRole('button', { name: 'Download' }).count()) === 0)
      await snap(page, 'standalone-share', true)
      await page.evaluate(() => (Navigator.prototype.canShare = () => false))
      await page.getByRole('radio', { name: 'Excel' }).click()
      await page.getByRole('button', { name: 'Create report' }).click()
      check(`${tag} without sharing it says to use Safari`, await appears(page.getByText('Open Bkodyssey in Safari', { exact: false })))
      await snap(page, 'standalone-no-share', true)
      await page.context().close()
    }
    check(`${tag} the mock understood every stage 5 request`, mock.failures.length === 0)
  } catch (error) {
    check(`${tag} stage 5 flow stopped: ${error.message.split('\n').slice(0, 5).join(' | ')}`, false)
    await session.page?.screenshot({ path: `${process.env.TEMP}/bk-fail-5-${width}-${scheme}.png` }).catch(() => {})
    await session.page?.context().close().catch(() => {})
  }
  deploy(false)
  if (mock.failures.length) console.log([...new Set(mock.failures)].join('\n'))
  await mock.db.close()
}
