import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
const headers = Object.fromEntries(vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]))
const html = readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n')

describe('vercel.json', () => {
  it('rewrites every path to the app', () => expect(vercel.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }]))

  it('sends the security headers', () => {
    expect(headers['X-Frame-Options']).toBe('DENY')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
  })

  it('allows the inline theme script by hash (update the hash if the script changes)', () => {
    const script = html.match(/<script>([\s\S]*?)<\/script>/)![1]
    const hash = createHash('sha256').update(script).digest('base64')
    expect(headers['Content-Security-Policy']).toContain(`'sha256-${hash}'`)
  })
})
