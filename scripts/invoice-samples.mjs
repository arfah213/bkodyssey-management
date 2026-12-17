// Sample invoices and the comparison with the owner's reference, into docs/samples.
// Payment details are made up; in the comparison image the reference's own are covered,
// so they are not copied anywhere. Run: node scripts/invoice-samples.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer as createHttp } from 'node:http'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const out = 'docs/samples'
mkdirSync(out, { recursive: true })

const vite = await createServer({ logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
const { sampleInvoices } = await vite.ssrLoadModule('/src/lib/invoices/samples.ts')
const { buildInvoicePdf } = await vite.ssrLoadModule('/src/lib/invoices/pdf.ts')
const logo = `data:image/png;base64,${readFileSync('src/assets/report-logo.png').toString('base64')}`
for (const [name, invoice] of sampleInvoices()) {
  const data = Buffer.from(buildInvoicePdf(invoice, logo))
  writeFileSync(`${out}/${name}.pdf`, data)
  console.log(`${out}/${name}.pdf (${data.length} bytes)`)
}
await vite.close()

// ---- reference | ours | difference, rendered by pdf.js at 2x
const files = {
  '/pdf.mjs': ['text/javascript', 'node_modules/pdfjs-dist/legacy/build/pdf.mjs'],
  '/pdf.worker.mjs': ['text/javascript', 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'],
  '/reference.pdf': ['application/pdf', 'docs/reference/invoice-reference.pdf'],
  '/ours.pdf': ['application/pdf', `${out}/invoice-reference-match.pdf`],
}
const server = createHttp((req, res) => {
  const found = files[req.url]
  res.setHeader('Content-Type', found?.[0] ?? 'text/html')
  res.end(found ? readFileSync(found[1]) : '<!doctype html><title>compare</title>')
})
await new Promise((resolve) => server.listen(4322, '127.0.0.1', resolve))
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch({ channel: 'msedge' }))
const page = await browser.newPage()
await page.goto('http://127.0.0.1:4322/')
const image = await page.evaluate(async () => {
  const pdfjs = await import('/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.mjs'
  const render = async (url) => {
    const doc = await pdfjs.getDocument({ url, standardFontDataUrl: undefined }).promise
    const pdfPage = await doc.getPage(1)
    const viewport = pdfPage.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    const context = canvas.getContext('2d')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    await pdfPage.render({ canvasContext: context, viewport }).promise
    return canvas
  }
  const reference = await render('/reference.pdf')
  const ours = await render('/ours.pdf')
  const { width, height } = reference
  // The owner's payment values are not copied: cover them before anything reads the pixels.
  const values = [170 * 2, 543 * 2, 200 * 2, 64 * 2]
  const cover = reference.getContext('2d')
  cover.fillStyle = '#bbb'
  cover.fillRect(...values)
  const difference = document.createElement('canvas')
  difference.width = width
  difference.height = height
  const a = reference.getContext('2d').getImageData(0, 0, width, height)
  const b = ours.getContext('2d').getImageData(0, 0, width, height)
  const d = new ImageData(width, height)
  for (let i = 0; i < a.data.length; i += 4) {
    const apart = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])
    // Unchanged pixels are faint, so the differences can be placed.
    const [r, g, bl] = apart > 24 ? [220, 30, 30] : [0, 1, 2].map((k) => 255 - (255 - a.data[i + k]) * 0.12)
    d.data.set([r, g, bl, 255], i)
  }
  difference.getContext('2d').putImageData(d, 0, 0)
  const marked = difference.getContext('2d')
  marked.fillStyle = '#f3b4b4'
  marked.fillRect(...values)
  marked.fillStyle = '#000'
  marked.font = '20px sans-serif'
  marked.fillText('payment values (made up in ours)', values[0] + 12, values[1] + 70)

  const sheet = document.createElement('canvas')
  const gap = 24
  sheet.width = width * 3 + gap * 2
  sheet.height = height + 40
  const context = sheet.getContext('2d')
  context.fillStyle = '#888'
  context.fillRect(0, 0, sheet.width, sheet.height)
  ;[reference, ours, difference].forEach((canvas, i) => context.drawImage(canvas, i * (width + gap), 40))
  context.fillStyle = '#fff'
  context.font = '24px sans-serif'
  ;['Reference (payment values covered)', 'Ours', 'Difference (red)'].forEach((label, i) => context.fillText(label, i * (width + gap) + 12, 28))
  return sheet.toDataURL('image/png')
})
writeFileSync(`${out}/invoice-compare.png`, Buffer.from(image.split(',')[1], 'base64'))
console.log(`${out}/invoice-compare.png`)
await browser.close()
server.close()
