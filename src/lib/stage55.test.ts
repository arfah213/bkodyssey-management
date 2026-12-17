import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import { installState } from './install'
import { exportChoice, isIOS } from './standalone'

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'

describe('which phone', () => {
  it.each([
    ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, true],
    ['iPad posing as a Mac', MAC, 5, true],
    ['a Mac', MAC, 0, false],
    ['Android', ANDROID, 5, false],
  ])('%s', (_name, ua, touch, expected) => expect(isIOS(ua, touch)).toBe(expected))
})

describe('sharing on Android follows each file', () => {
  const android = { standalone: true, ios: false }
  it('shares and downloads a PDF', () => expect(exportChoice({ ...android, canShare: true })).toMatchObject({ share: true, download: true }))
  it('only downloads an Excel file Chrome won’t share', () => expect(exportChoice({ ...android, canShare: false })).toEqual({ share: false, download: true, message: null }))
})

describe('the install row', () => {
  it.each([
    [{ standalone: true, ios: true, prompt: false }, 'installed'],
    [{ standalone: true, ios: false, prompt: true }, 'installed'],
    [{ standalone: false, ios: false, prompt: true }, 'available'],
    [{ standalone: false, ios: true, prompt: false }, 'ios'],
    [{ standalone: false, ios: false, prompt: false }, 'hidden'],
  ] as const)('%o is %s', (input, state) => expect(installState(input)).toBe(state))
})

describe('maskable icon', () => {
  it('keeps the mark inside the middle 80% circle', async () => {
    const { data, info } = await sharp('public/pwa-maskable-512.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    const centre = info.width / 2
    let furthest = 0
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const i = (y * info.width + x) * 4
        // The yellow mark: bright red and green on the ink background.
        if (data[i] > 120 && data[i + 1] > 100) furthest = Math.max(furthest, Math.hypot(x + 0.5 - centre, y + 0.5 - centre))
      }
    }
    expect(furthest).toBeGreaterThan(0)
    expect(furthest).toBeLessThanOrEqual(info.width * 0.4)
  })
})
