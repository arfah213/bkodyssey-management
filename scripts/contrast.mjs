// WCAG contrast of every token text/background pair. Run: node scripts/contrast.mjs
import { readFileSync } from 'node:fs'

const css = readFileSync('src/theme/tokens.css', 'utf8')
const tokens = (theme) => {
  const block = css.split(`[data-theme='${theme}'] {`)[1].split('}')[0]
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]))
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mix = (top, bottom, amount) => `#${rgb(top).map((c, i) => Math.round(c * amount + rgb(bottom)[i] * (1 - amount)).toString(16).padStart(2, '0')).join('')}`
const luminance = (hex) =>
  rgb(hex).map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const pairs = []
for (const fg of ['text', 'text-muted', 'text-subtle', 'danger', 'info', 'success', 'neutral'])
  for (const bg of ['bg', 'surface', 'surface-nav']) pairs.push([fg, bg])
pairs.push(['on-brand', 'brand'], ['on-ink', 'ink'], ['on-ink-muted', 'ink'], ['brand', 'ink'], ['surface', 'danger'], ['surface', 'text'])

let fails = 0
const report = (r, need, label) => {
  if (r < need) fails++
  console.log(`${r >= need ? 'pass' : 'FAIL'}  ${r.toFixed(2).padStart(5)}  ${label}`)
}

for (const theme of ['light', 'dark']) {
  const t = tokens(theme)
  console.log(`\n${theme}`)
  for (const [fg, bg] of pairs) {
    const r = ratio(t[fg], t[bg])
    report(r, 4.5, `${fg} on ${bg}`)
  }
  for (const tone of ['danger', 'info', 'success', 'neutral']) {
    const r = ratio(t[tone], mix(t[tone], t.surface, 0.1))
    report(r, 4.5, `${tone} on its 10% tint (pill)`)
  }
  // Unchecked checkbox, unselected radio and switch-off track (WCAG 1.4.11).
  for (const bg of ['bg', 'surface']) report(ratio(t['control-border'], t[bg]), 3, `control-border on ${bg} (needs 3:1)`)
}

console.log(`\n${fails} fails`)
process.exit(fails ? 1 : 0)
