import { Check, ChevronsUpDown, Plus, Search } from 'lucide-react'
import { Popover as P } from 'radix-ui'
import { useId, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib/cn'
import { controlBox, useFieldControl } from './field'
import { usePortalContainer } from './portal'
import { optionRow, panel, type Option } from './select'
import { Skeleton } from './skeleton'
import { useBackClose } from '../../lib/overlays'

type ListProps = {
  options: Option[]
  value?: string
  onSelect: (value: string) => void
  onCreate?: (query: string) => void
  loading?: boolean
  searchPlaceholder?: string
}

/** Search field plus results. "Create new…" is always the last item when onCreate is given. */
export function ComboboxList({ options, value, onSelect, onCreate, loading, searchPlaceholder = 'Search' }: ListProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const needle = query.trim().toLowerCase()
  const matches = loading ? [] : options.filter((o) => `${o.label} ${o.detail ?? ''}`.toLowerCase().includes(needle))
  const count = matches.length + (onCreate ? 1 : 0)
  const index = Math.min(active, Math.max(count - 1, 0))

  const choose = (i: number) => {
    if (i < matches.length) onSelect(matches[i].value)
    else onCreate?.(query.trim())
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && count) {
      e.preventDefault()
      const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + count) % count
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (count) choose(index)
    }
  }

  return (
    <>
      <div data-ring="wrap" className="flex h-11 items-center gap-2 rounded-t-card hair-b border-line px-3">
        <Search size={18} strokeWidth={1.75} className="text-muted" aria-hidden="true" />
        <input
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={count ? `${listId}-${index}` : undefined}
          aria-label={searchPlaceholder}
          className="h-full w-full border-0 bg-transparent p-0 text-input"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      <div id={listId} role="listbox" className="max-h-60 overflow-y-auto overscroll-contain p-1">
        {loading && (
          <div className="flex flex-col gap-3 p-3" aria-label="Loading results">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}
        {!loading && matches.length === 0 && <p className="m-0 px-3 py-2 text-secondary text-muted">No matches</p>}
        {matches.map((option, i) => (
          <button
            key={option.value}
            id={`${listId}-${i}`}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={option.value === value}
            data-highlighted={i === index ? '' : undefined}
            className={optionRow}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}
          >
            <span className="min-w-0">
              <span className="block truncate">{option.label}</span>
              {option.detail && <span className="block truncate text-secondary text-muted">{option.detail}</span>}
            </span>
            {option.value === value && <Check size={18} strokeWidth={1.75} className="shrink-0" />}
          </button>
        ))}
        {onCreate && (
          <button
            id={`${listId}-${matches.length}`}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={false}
            data-highlighted={index === matches.length ? '' : undefined}
            className={cn(optionRow, '!justify-start')}
            onPointerMove={() => setActive(matches.length)}
            onClick={() => choose(matches.length)}
          >
            <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
            {query.trim() ? `Create new "${query.trim()}"` : 'Create new…'}
          </button>
        )}
      </div>
    </>
  )
}

type ComboboxProps = ListProps & {
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  'data-force'?: string
  'aria-label'?: string
}

export function Combobox({ options, value, onSelect, onCreate, loading, searchPlaceholder, placeholder = 'Choose', disabled, invalid, ...rest }: ComboboxProps) {
  const [open, setOpen] = useState(false)
  useBackClose(open, () => setOpen(false))
  const field = useFieldControl(invalid)
  const container = usePortalContainer()
  const selected = options.find((o) => o.value === value)
  const pick = (fn: (arg: string) => void) => (arg: string) => {
    setOpen(false)
    fn(arg)
  }
  return (
    <P.Root modal open={open} onOpenChange={setOpen}>
      <P.Trigger
        className={cn(controlBox(field.invalid, disabled), 'h-12 justify-between text-left lg:h-11', !selected && 'text-subtle')}
        disabled={disabled}
        aria-busy={loading || undefined}
        {...field.aria}
        {...rest}
      >
        {loading ? <Skeleton className="h-4 w-32" /> : <span className="truncate">{selected?.label ?? placeholder}</span>}
        <ChevronsUpDown size={18} strokeWidth={1.75} className="shrink-0 text-muted" aria-hidden="true" />
      </P.Trigger>
      <P.Portal container={container}>
        <P.Content align="start" sideOffset={4} collisionPadding={8} className={cn(panel, 'z-50 w-[max(var(--radix-popover-trigger-width),240px)] animate-fade')}>
          <ComboboxList
            options={options}
            value={value}
            loading={loading}
            searchPlaceholder={searchPlaceholder}
            onSelect={pick(onSelect)}
            onCreate={onCreate && pick(onCreate)}
          />
        </P.Content>
      </P.Portal>
    </P.Root>
  )
}
