// Renders every icon from public/favicon.svg. Run: npm run icons
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const svg = readFileSync('public/favicon.svg', 'utf8')
// Maskable icons get cropped to a circle of 80%, so the mark is scaled down inside the same ink square.
const maskable = svg.replace('<path ', '<path transform="translate(375 375) scale(.85) translate(-375 -375)" ')

const render = (source, size, name) =>
  sharp(Buffer.from(source), { density: 300 }).resize(size, size).flatten({ background: '#020712' }).png().toFile(`public/${name}`)

await Promise.all([
  render(svg, 32, 'favicon-32.png'),
  render(svg, 180, 'apple-touch-icon.png'),
  render(svg, 192, 'pwa-192.png'),
  render(svg, 512, 'pwa-512.png'),
  render(maskable, 512, 'pwa-maskable-512.png'),
  sharp(Buffer.from(svg), { density: 600 }).resize(384, 384).png().toFile('src/assets/report-logo.png'),
])
console.log('Icons written to public/')
