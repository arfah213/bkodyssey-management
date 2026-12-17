// Reads a PDF's text runs and drawn shapes, in pt from the top-left, so the invoice can
// be compared with the owner's reference. Used by the position test.
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const round = (n) => Math.round(n * 100) / 100
const multiply = (a, b) => [
  a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1],
  a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3],
  a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5],
]

export async function extractPdf(data) {
  const doc = await getDocument({ data: new Uint8Array(data), verbosity: 0, useSystemFonts: false, disableFontFace: true }).promise
  const pages = []
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number)
    const height = page.view[3]
    const list = await page.getOperatorList()
    const texts = []
    const shapes = []
    let state = { fill: '#000000', stroke: '#000000', width: 1, ctm: [1, 0, 0, 1, 0, 0] }
    const stack = []
    let font = ''
    let size = 0
    let line = [1, 0, 0, 1, 0, 0]
    let text = [1, 0, 0, 1, 0, 0]
    let leading = 0
    let path = []
    const point = (x, y) => {
      const m = state.ctm
      return [round(m[0] * x + m[2] * y + m[4]), round(height - (m[1] * x + m[3] * y + m[5]))]
    }
    const paint = (kind) => {
      for (const shape of path) {
        shapes.push({
          ...shape,
          ...(kind !== 'stroke' && { fill: state.fill }),
          ...(kind !== 'fill' && { stroke: state.stroke, width: round(state.width * Math.abs(state.ctm[0])) }),
        })
      }
      path = []
    }
    const move = (x, y) => {
      line = multiply(line, [1, 0, 0, 1, x, y])
      text = [...line]
    }
    for (let i = 0; i < list.fnArray.length; i++) {
      const op = list.fnArray[i]
      const args = list.argsArray[i]
      if (op === OPS.save) stack.push({ ...state })
      else if (op === OPS.restore) state = stack.pop() ?? state
      else if (op === OPS.transform) state.ctm = multiply(state.ctm, args)
      else if (op === OPS.setFillRGBColor) state.fill = String(args.length === 1 ? args[0] : `#${[...args].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`)
      else if (op === OPS.setStrokeRGBColor) state.stroke = String(args.length === 1 ? args[0] : `#${[...args].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`)
      else if (op === OPS.setLineWidth) state.width = args[0]
      else if (op === OPS.beginText) line = text = [1, 0, 0, 1, 0, 0]
      else if (op === OPS.setFont) {
        const found = await new Promise((resolve) => page.commonObjs.get(args[0], resolve))
        font = found.name
        size = args[1]
      } else if (op === OPS.setTextMatrix) {
        const m = args.length === 1 ? args[0] : args
        line = [m[0], m[1], m[2], m[3], m[4], m[5]]
        text = [...line]
      } else if (op === OPS.moveText) move(args[0], args[1])
      else if (op === OPS.setLeading) leading = args[0]
      else if (op === OPS.setLeadingMoveText) {
        leading = -args[1]
        move(args[0], args[1])
      } else if (op === OPS.nextLine) move(0, -leading)
      else if (op === OPS.showText) {
        const glyphs = args[0]
        const content = glyphs.map((g) => (typeof g === 'object' && g ? g.unicode : '')).join('')
        const advance = glyphs.reduce((sum, g) => sum + (typeof g === 'number' ? -g : (g?.width ?? 0)), 0) * (size / 1000)
        const [x, y] = point(text[4], text[5])
        if (content.trim()) texts.push({ text: content, font, size: round(size * Math.abs(text[0])), color: state.fill, x, y, width: round(advance) })
        text = multiply(text, [1, 0, 0, 1, advance, 0])
      } else if (op === OPS.constructPath) {
        // pdfjs 4: [ops, coordinates, minMax]
        const [ops, coords] = args
        let at = 0
        let current = null
        for (const o of ops) {
          if (o === OPS.rectangle) {
            const [x, y, w, h] = coords.slice(at, (at += 4))
            const [x0, y0] = point(x, y)
            const [x1, y1] = point(x + w, y + h)
            path.push({ type: 'rect', x: Math.min(x0, x1), y: Math.min(y0, y1), w: round(Math.abs(x1 - x0)), h: round(Math.abs(y1 - y0)) })
          } else if (o === OPS.moveTo) current = point(coords[at++], coords[at++])
          else if (o === OPS.lineTo) {
            const next = point(coords[at++], coords[at++])
            path.push({ type: 'line', x: current[0], y: current[1], x2: next[0], y2: next[1] })
            current = next
          } else if (o === OPS.curveTo) at += 6
          else if (o === OPS.curveTo2 || o === OPS.curveTo3) at += 4
        }
      } else if (op === OPS.stroke || op === OPS.closeStroke) paint('stroke')
      else if (op === OPS.fill || op === OPS.eoFill) paint('fill')
      else if (op === OPS.fillStroke || op === OPS.eoFillStroke || op === OPS.closeFillStroke) paint('both')
      else if (op === OPS.endPath) path = []
    }
    pages.push({ texts, shapes })
  }
  await doc.destroy()
  return pages
}
