// Rows that can be added, removed and reordered: drag or arrow keys on laptop, the
// row menu everywhere.
import { ArrowDown, ArrowUp, GripVertical, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { Button, IconButton } from './button'
import { DropdownMenu } from './dropdown-menu'
import { TextInput } from './input'

export const move = <T,>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length || from === to) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

type Props<T> = {
  items: T[]
  onChange: (items: T[]) => void
  itemKey: (item: T) => string
  /** Names a row for screen readers, such as "Item 2". */
  name: (index: number) => string
  /** `controls` are the drag handle and the row menu, to place inside the row. */
  children: (item: T, index: number, controls: { handle: ReactNode; menu: ReactNode }) => ReactNode
  /** The last row can't be removed below this many. */
  min?: number
}

export function SortableList<T>({ items, onChange, itemKey, name, children, min = 0 }: Props<T>) {
  const laptop = useIsLaptop()
  const list = useRef<HTMLOListElement>(null)
  const latest = useRef(items)
  latest.current = items

  // Window listeners, because reordering moves DOM nodes and would drop pointer capture.
  const startDrag = (key: string) => (e: PointerEvent) => {
    e.preventDefault()
    const drag = (event: globalThis.PointerEvent) => {
      const to = [...(list.current?.children ?? [])].findIndex((row) => {
        const box = row.getBoundingClientRect()
        return event.clientY >= box.top && event.clientY <= box.bottom
      })
      const from = latest.current.findIndex((item) => itemKey(item) === key)
      if (to >= 0 && to !== from) onChange(move(latest.current, from, to))
    }
    const stop = () => {
      window.removeEventListener('pointermove', drag)
      window.removeEventListener('pointerup', stop)
    }
    window.addEventListener('pointermove', drag)
    window.addEventListener('pointerup', stop)
  }
  const onKey = (index: number) => (e: KeyboardEvent) => {
    const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
    if (!step) return
    e.preventDefault()
    onChange(move(items, index, index + step))
  }

  return (
    <ol ref={list} className="m-0 flex list-none flex-col gap-3 p-0">
      {items.map((item, i) => (
        <li key={itemKey(item)} aria-label={name(i)}>
          {children(item, i, {
            handle: laptop && (
              <button
                type="button"
                aria-label={`Reorder ${name(i).toLowerCase()}. Drag, or use the arrow keys`}
                onPointerDown={startDrag(itemKey(item))}
                onKeyDown={onKey(i)}
                className="flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-control border-0 bg-transparent p-0 text-muted hov:bg-hover prs:cursor-grabbing prs:bg-pressed"
              >
                <GripVertical size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ),
            menu: (
              <DropdownMenu
                trigger={<IconButton icon={MoreHorizontal} label={`${name(i)} options`} />}
                items={[
                  { label: 'Move up', icon: ArrowUp, disabled: i === 0, onSelect: () => onChange(move(items, i, i - 1)) },
                  { label: 'Move down', icon: ArrowDown, disabled: i === items.length - 1, onSelect: () => onChange(move(items, i, i + 1)) },
                  { label: 'Remove', icon: Trash2, destructive: true, disabled: items.length <= min, onSelect: () => onChange(items.filter((_, n) => n !== i)) },
                ]}
              />
            ),
          })}
        </li>
      ))}
    </ol>
  )
}

export type Line = { key: string; text: string }
export const toLines = (values: string[]): Line[] => values.map((text) => ({ key: crypto.randomUUID(), text }))

/** A list of short lines of text, such as what a package includes. */
export function ListEditor({ lines, onChange, noun, addLabel }: { lines: Line[]; onChange: (lines: Line[]) => void; noun: string; addLabel: string }) {
  return (
    <div className="flex flex-col gap-3">
      <SortableList items={lines} onChange={onChange} itemKey={(l) => l.key} name={(i) => `${noun} ${i + 1}`}>
        {(line, i, { handle, menu }) => (
          <div className="flex items-center gap-1">
            {handle}
            <TextInput className="flex-1" autoComplete="off" aria-label={`${noun} ${i + 1}`} value={line.text} onChange={(e) => onChange(lines.map((l) => (l.key === line.key ? { ...l, text: e.target.value } : l)))} />
            {menu}
          </div>
        )}
      </SortableList>
      <Button icon={Plus} className="self-start" onClick={() => onChange([...lines, { key: crypto.randomUUID(), text: '' }])}>
        {addLabel}
      </Button>
    </div>
  )
}
