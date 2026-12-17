// The invoice on screen: the same list of shapes the PDF is drawn from, as inline SVG.
// It is paper, so it keeps the invoice's own colours in both themes.
import { useMemo } from 'react'
import logo from '../../assets/report-logo.png?url'
import { colors, layoutInvoice, PAGE, type Measure } from '../../lib/invoices/layout'
import type { InvoiceDoc } from '../../lib/invoices/model'

const FAMILY = 'Helvetica, Arial, sans-serif'

let context: CanvasRenderingContext2D | null = null
const measure: Measure = (text, size, bold) => {
  context ??= document.createElement('canvas').getContext('2d')!
  // Measured ten times larger: small sizes round badly.
  context.font = `${bold ? 'bold ' : ''}${size * 10}px ${FAMILY}`
  return context.measureText(text).width / 10
}

export function InvoicePreview({ invoice }: { invoice: InvoiceDoc }) {
  const pages = useMemo(() => layoutInvoice(invoice, measure), [invoice])
  return (
    <div className="flex flex-col gap-3">
      {pages.map((ops, page) => (
        <svg
          key={page}
          role="img"
          aria-label={`Preview of invoice ${invoice.number || 'not yet numbered'}, page ${page + 1} of ${pages.length}`}
          viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
          className="h-auto w-full rounded-control hair border-line"
          style={{ background: 'white', fontFamily: FAMILY, fontVariantNumeric: 'normal' }}
        >
          {ops.map((op, i) => {
            if (op.t === 'text') {
              return (
                <text key={i} x={op.x} y={op.y} fontSize={op.size} fontWeight={op.bold ? 700 : 400} fill={op.color} textAnchor={op.align === 'right' ? 'end' : op.align === 'center' ? 'middle' : 'start'} style={{ whiteSpace: 'pre' }}>
                  {op.text}
                </text>
              )
            }
            if (op.t === 'rect') return <rect key={i} x={op.x} y={op.y} width={op.w} height={op.h} fill={op.fill} />
            if (op.t === 'line') return <line key={i} x1={op.x1} y1={op.y1} x2={op.x2} y2={op.y2} stroke={colors.line} strokeWidth={op.width} />
            if (op.t === 'logo') return <image key={i} href={logo} x={op.x} y={op.y} width={op.size} height={op.size} />
            return (
              <text key={i} x={PAGE.width / 2} y={PAGE.height / 2} fontSize={150} fontWeight={700} fill={colors.ink} opacity={0.1} textAnchor="middle" transform={`rotate(-35 ${PAGE.width / 2} ${PAGE.height / 2})`}>
                {op.text}
              </text>
            )
          })}
        </svg>
      ))}
    </div>
  )
}
