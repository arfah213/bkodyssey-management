import { describe, expect, it, vi } from 'vitest'
import { fileNameParts, initials } from './format'
import { watchForUpdate } from './pwa'
import { exportChoice, NO_SHARE_MESSAGE } from './standalone'
import { requestReload, unsaved } from './unsaved-state'

describe('initials', () => {
  it.each([
    ['Ayesha Khan', 'AK'],
    ['Ayesha Khan (demo)', 'AK'],
    ['@Ali - Raza!', 'AR'],
    ['  muhammad  bin  qasim ', 'MQ'],
    ['Zara', 'Z'],
    ['3M Traders', 'MT'],
    ['(demo)', 'D'],
    ['123', ''],
    ['عائشہ خان', 'ع'],
  ])('%s gives "%s"', (name, expected) => expect(initials(name)).toBe(expected))
})

describe('long file names', () => {
  it('breaks after _ or -, never inside the extension', () => {
    const name = 'Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf'
    const parts = fileNameParts(name)
    expect(parts.join('')).toBe(name)
    expect(parts.at(-1)).toBe('31.pdf')
    expect(parts.slice(0, -1).every((p) => /[_-]$/.test(p))).toBe(true)
  })
  it('keeps a name with no break points whole', () => expect(fileNameParts('report.pdf')).toEqual(['report.pdf']))
})

describe('export in the home-screen app', () => {
  it('offers both in a browser', () => expect(exportChoice({ standalone: false, ios: true, canShare: true })).toEqual({ share: true, download: true, message: null }))
  it('downloads where sharing is unsupported', () => expect(exportChoice({ standalone: false, ios: false, canShare: false })).toEqual({ share: false, download: true, message: null }))
  it('shares only in the iPhone app', () => expect(exportChoice({ standalone: true, ios: true, canShare: true })).toEqual({ share: true, download: false, message: null }))
  it('explains when the iPhone app can do neither', () => expect(exportChoice({ standalone: true, ios: true, canShare: false })).toEqual({ share: false, download: false, message: NO_SHARE_MESSAGE }))
  it('still downloads in an installed desktop app', () => expect(exportChoice({ standalone: true, ios: false, canShare: false }).download).toBe(true))
})

describe('updates never lose typing', () => {
  it('asks first when a form has unsaved typing', () => {
    const apply = vi.fn()
    const confirm = vi.fn()
    unsaved.set('a', true)
    requestReload(apply, confirm)
    expect(apply).not.toHaveBeenCalled()
    expect(confirm).toHaveBeenCalled()
    unsaved.set('a', false)
    requestReload(apply, confirm)
    expect(apply).toHaveBeenCalledTimes(1)
  })

  it('reloads only after being asked, even if another tab took the update', async () => {
    vi.stubGlobal('document', { addEventListener: () => {} })
    const listeners: Record<string, () => void> = {}
    const posted: unknown[] = []
    const worker = {
      controller: {},
      addEventListener: (type: string, fn: () => void) => void (listeners[type] = fn),
      register: async () => ({ waiting: { postMessage: (m: unknown) => posted.push(m) }, addEventListener: () => {}, update: async () => {} }),
    }
    const reload = vi.fn()
    let apply: (() => void) | undefined
    await watchForUpdate((fn) => (apply = fn), worker as never, reload)
    listeners.controllerchange()
    expect(reload).not.toHaveBeenCalled()
    apply!()
    expect(posted).toEqual([{ type: 'SKIP_WAITING' }])
    listeners.controllerchange()
    expect(reload).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
})
