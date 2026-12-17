import { ArrowDown, ArrowUp, GripVertical, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { draftTotals, moveItem, newDraft, type AdDraft } from '../../lib/ads'
import { adTypeOptions, platformOptions } from '../../lib/constants'
import { todayISO } from '../../lib/dates'
import { formatRs, plural } from '../../lib/format'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { AmountInput, Button, Checkbox, ConfirmDialog, DropdownMenu, DurationInput, Field, IconButton, Select, TextInput } from '../ui'

const NONE = 'none'
const withNone = (options: Array<{ value: string; label: string }>) => [{ value: NONE, label: 'Not set' }, ...options]

type Props = { value: AdDraft[]; onChange: (drafts: AdDraft[]) => void; adTypes: string[] }

/** One block per ad: add, remove (after a confirm) and reorder. */
export function AdsEditor({ value, onChange, adTypes }: Props) {
  const laptop = useIsLaptop()
  const list = useRef<HTMLOListElement>(null)
  const latest = useRef(value)
  latest.current = value
  const [removing, setRemoving] = useState<number | null>(null)

  const update = (index: number, patch: Partial<AdDraft>) => onChange(value.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  const add = () => {
    const last = value.at(-1)
    onChange([...value, newDraft({ title: `Ad ${value.length + 1}`, ad_type: last?.ad_type || adTypes[0] || '', duration: last?.duration ?? '' })])
  }

  // Window listeners, because reordering moves DOM nodes and would drop pointer capture.
  const startDrag = (key: string) => (e: PointerEvent) => {
    e.preventDefault()
    const move = (event: globalThis.PointerEvent) => {
      const items = [...(list.current?.children ?? [])]
      const to = items.findIndex((item) => {
        const box = item.getBoundingClientRect()
        return event.clientY >= box.top && event.clientY <= box.bottom
      })
      const from = latest.current.findIndex((d) => d.key === key)
      if (to >= 0 && to !== from) onChange(moveItem(latest.current, from, to))
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
  }
  const onHandleKey = (index: number) => (e: KeyboardEvent) => {
    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!step) return
    e.preventDefault()
    onChange(moveItem(value, index, index + step))
  }

  const totals = draftTotals(value)
  return (
    <div className="flex flex-col gap-3">
      <ol ref={list} className="m-0 flex list-none flex-col gap-3 p-0">
        {value.map((ad, i) => {
          const name = ad.title || `Ad ${i + 1}`
          return (
            <li key={ad.key} aria-label={`Ad ${i + 1}`} className="flex flex-col gap-4 rounded-card hair border-line p-3">
              <div className="flex items-end gap-2">
                {laptop && (
                  <button
                    type="button"
                    aria-label={`Reorder ${name}. Drag, or use the arrow keys`}
                    onPointerDown={startDrag(ad.key)}
                    onKeyDown={onHandleKey(i)}
                    className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-control border-0 bg-transparent p-0 text-muted hov:bg-hover prs:cursor-grabbing prs:bg-pressed"
                  >
                    <GripVertical size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
                <Field label={`Title of ad ${i + 1}`} className="flex-1">
                  <TextInput autoComplete="off" placeholder={`Ad ${i + 1}`} value={ad.title} onChange={(e) => update(i, { title: e.target.value })} />
                </Field>
                <DropdownMenu
                  trigger={<IconButton icon={MoreHorizontal} label={`Ad ${i + 1} options`} />}
                  items={[
                    { label: 'Move up', icon: ArrowUp, disabled: i === 0, onSelect: () => onChange(moveItem(value, i, i - 1)) },
                    { label: 'Move down', icon: ArrowDown, disabled: i === value.length - 1, onSelect: () => onChange(moveItem(value, i, i + 1)) },
                    { label: 'Remove', icon: Trash2, destructive: true, onSelect: () => setRemoving(i) },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Field label="Type">
                  <Select options={withNone(adTypeOptions)} value={ad.ad_type || NONE} onValueChange={(v) => update(i, { ad_type: v === NONE ? '' : v })} />
                </Field>
                <Field label="Platform">
                  <Select options={withNone(platformOptions)} value={ad.platform || NONE} onValueChange={(v) => update(i, { platform: v === NONE ? '' : v })} />
                </Field>
                <Field label="Duration">
                  <DurationInput shortcuts={false} value={ad.duration} onValueChange={(duration) => update(i, { duration })} />
                </Field>
                <Field label="Price">
                  <AmountInput value={ad.price} onValueChange={(price) => update(i, { price })} />
                </Field>
              </div>
              <Checkbox label="Delivered" checked={Boolean(ad.delivered_on)} onCheckedChange={(on) => update(i, { delivered_on: on ? todayISO() : null })} />
            </li>
          )
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button icon={Plus} onClick={add}>
          Add ad
        </Button>
        <p className="m-0 text-row" role="status">
          {plural(totals.count, 'ad')} · Total {totals.total == null ? '—' : formatRs(totals.total)}
        </p>
      </div>
      <ConfirmDialog
        open={removing != null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing != null ? value[removing]?.title || `ad ${removing + 1}` : 'this ad'}?`}
        description="Its details are removed when you save."
        confirmLabel="Remove"
        destructive
        onConfirm={() => {
          onChange(value.filter((_, i) => i !== removing))
          setRemoving(null)
        }}
      />
    </div>
  )
}
