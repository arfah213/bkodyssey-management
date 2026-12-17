// Development only (never in production builds). Every component from PLAN.md
// section 6.9 in every state, light and dark side by side.
import { CircleDollarSign, Inbox, MessageCircle, MoreHorizontal, Pencil, Phone, Plus, Trash2, DatabaseZap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card as LayoutCard } from '../components/layout/card'
import { DrawerSurface } from '../components/layout/drawer'
import { FormOverlay } from '../components/layout/form-overlay'
import { FieldRow, FormSection } from '../components/layout/form-section'
import { Grid, Main, Side } from '../components/layout/grid'
import { InlineEmpty } from '../components/layout/inline-empty'
import { KeyFigures } from '../components/layout/key-figures'
import { Page } from '../components/layout/page'
import { StageTrack } from '../components/layout/stage-track'
import { InvoicePreview } from '../components/invoices/preview'
import { ProjectPicker } from '../components/invoices/project-picker'
import { VoidPill } from '../components/invoices/void-pill'
import { matchInvoice } from '../lib/invoices/samples'
import { Missing } from '../components/layout/missing'
import { UNREACHABLE_MESSAGE } from '../lib/reachability'
import { NO_SHARE_MESSAGE } from '../lib/standalone'
import * as U from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'

type State = 'default' | 'hover' | 'pressed' | 'focus' | 'disabled' | 'error' | 'loading'
const interactive: State[] = ['default', 'hover', 'pressed', 'focus', 'disabled']
const withError: State[] = [...interactive, 'error']
const force = (state: State) => (state === 'hover' || state === 'pressed' || state === 'focus' ? state : undefined)
const noop = () => {}
const errorText = 'This needs a value'

const options: U.Option[] = [
  { value: 'starter', label: 'Starter, 2 reels', detail: 'Rs 40,000' },
  { value: 'growth', label: 'Growth, 5 reels', detail: 'Rs 95,000' },
  { value: 'tvc', label: 'TV commercial', detail: 'Rs 350,000' },
]
const adTypes = ['Reel', 'Story', 'TV', 'YouTube'].map((v) => ({ value: v, label: v }))

function Case({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2 min-w-0' : 'min-w-0'}>
      <p className="m-0 pb-1 text-label text-muted">{label}</p>
      {children}
    </div>
  )
}

function States({ states, children, wide }: { states: State[]; children: (state: State) => ReactNode; wide?: boolean }) {
  return (
    <div className="grid grid-cols-2 items-start gap-3">
      {states.map((state) => (
        <Case key={state} label={state} wide={wide}>
          {children(state)}
        </Case>
      ))}
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="display m-0 text-body">{title}</h3>
      {children}
    </div>
  )
}

/** A field-wrapped control in each state, with the error message slot. */
function FieldStates({ label, children, states = withError }: { label: string; states?: State[]; children: (state: State) => ReactNode }) {
  return (
    <States states={states}>
      {(state) => (
        <U.Field label={label} error={state === 'error' ? errorText : undefined} helper={state === 'default' ? 'Optional' : undefined}>
          {children(state)}
        </U.Field>
      )}
    </States>
  )
}

function Buttons() {
  const variants = ['primary', 'secondary', 'ghost', 'destructive'] as const
  return (
    <>
      {variants.map((variant) => (
        <Block key={variant} title={`${variant[0].toUpperCase()}${variant.slice(1)} button`}>
          <States states={[...interactive, 'loading']}>
            {(s) => (
              <U.Button variant={variant} data-force={force(s)} disabled={s === 'disabled'} loading={s === 'loading'}>
                Save project
              </U.Button>
            )}
          </States>
        </Block>
      ))}
      <Block title="Icon button and small size">
        <States states={[...interactive, 'loading']}>
          {(s) => (
            <div className="flex gap-2">
              <U.IconButton icon={Pencil} label="Edit" data-force={force(s)} disabled={s === 'disabled'} loading={s === 'loading'} />
              <U.Button size="sm" icon={Plus} data-force={force(s)} disabled={s === 'disabled'} loading={s === 'loading'}>
                Add
              </U.Button>
            </div>
          )}
        </States>
      </Block>
    </>
  )
}

function TextEntry() {
  const [text, setText] = useState('Ayesha Khan')
  const [notes, setNotes] = useState('Two reels for Eid.\nShoot in Lahore.')
  const [search, setSearch] = useState('khan')
  const [amount, setAmount] = useState<number | null>(125000)
  const [phone, setPhone] = useState('03191234567')
  const common = (s: State) => ({ 'data-force': force(s), disabled: s === 'disabled' })
  return (
    <>
      <Block title="Text input">
        <FieldStates label="Name">{(s) => <U.TextInput {...common(s)} value={text} onChange={(e) => setText(e.target.value)} />}</FieldStates>
        <U.Field label="Empty, with placeholder">
          <U.TextInput placeholder="Contact person" />
        </U.Field>
      </Block>
      <Block title="Textarea (auto-grows)">
        <FieldStates label="Notes">{(s) => <U.Textarea {...common(s)} value={notes} onChange={(e) => setNotes(e.target.value)} />}</FieldStates>
      </Block>
      <Block title="Search input">
        <FieldStates label="Search clients">{(s) => <U.SearchInput {...common(s)} value={search} onValueChange={setSearch} />}</FieldStates>
      </Block>
      <Block title="Amount input">
        <FieldStates label="Total price">{(s) => <U.AmountInput {...common(s)} value={amount} onValueChange={setAmount} />}</FieldStates>
      </Block>
      <Block title="Phone input">
        <FieldStates label="Phone">{(s) => <U.PhoneInput {...common(s)} value={phone} onValueChange={setPhone} />}</FieldStates>
      </Block>
    </>
  )
}

/** The open list of a popover-style control, drawn inline. */
const StaticMenu = ({ children }: { children: ReactNode }) => <div className="rounded-card hair border-line bg-surface p-1 shadow-float">{children}</div>

function Choosing() {
  const [picked, setPicked] = useState('growth')
  const [chips, setChips] = useState(['Reel'])
  const [checked, setChecked] = useState(true)
  const [radio, setRadio] = useState('advance')
  const [on, setOn] = useState(true)
  const [segment, setSegment] = useState<'system' | 'light' | 'dark'>('system')
  const common = (s: State) => ({ 'data-force': force(s), disabled: s === 'disabled' })
  const radios = [{ value: 'advance', label: 'Advance' }, { value: 'final', label: 'Final' }]
  return (
    <>
      <Block title="Select">
        <FieldStates label="Package" states={[...withError, 'loading']}>
          {(s) => <U.Select {...common(s)} loading={s === 'loading'} options={options} value={s === 'loading' ? undefined : picked} onValueChange={setPicked} />}
        </FieldStates>
        <Case label="open list: default, hover, pressed, focus, disabled option">
          <StaticMenu>
            {interactive.map((s, i) => (
              <div key={s} className={U.optionRow} data-force={force(s)} data-disabled={s === 'disabled' ? '' : undefined}>
                {s === 'default' ? 'Selected: Starter, 2 reels' : `${s}: ${options[i % 3].label}`}
              </div>
            ))}
          </StaticMenu>
        </Case>
      </Block>
      <Block title="Combobox with search">
        <FieldStates label="Client package" states={[...withError, 'loading']}>
          {(s) => (
            <U.Combobox {...common(s)} loading={s === 'loading'} options={options} value={picked} onSelect={setPicked} onCreate={noop} />
          )}
        </FieldStates>
        <div className="grid grid-cols-2 items-start gap-3">
          <Case label="open, with Create new">
            <StaticMenu>
              <U.ComboboxList options={options} value={picked} onSelect={setPicked} onCreate={noop} />
            </StaticMenu>
          </Case>
          <Case label="open, loading">
            <StaticMenu>
              <U.ComboboxList options={[]} onSelect={noop} loading />
            </StaticMenu>
          </Case>
        </div>
      </Block>
      <Block title="Multi-select chips">
        <FieldStates label="Ad types">{(s) => <U.MultiSelectChips {...common(s)} options={adTypes} value={chips} onValueChange={setChips} />}</FieldStates>
      </Block>
      <Block title="Checkbox">
        <States states={withError}>
          {(s) => <U.Checkbox {...common(s)} label="Product received" checked={checked} onCheckedChange={setChecked} error={s === 'error' ? errorText : undefined} />}
        </States>
        <U.Checkbox label="Unchecked" checked={false} onCheckedChange={noop} />
      </Block>
      <Block title="Radio group">
        <States states={withError}>
          {(s) => <U.RadioGroup {...common(s)} aria-label="Payment kind" options={radios} value={radio} onValueChange={setRadio} error={s === 'error' ? errorText : undefined} />}
        </States>
      </Block>
      <Block title="Switch">
        <States states={withError}>
          {(s) => <U.Switch {...common(s)} label="Active" checked={on} onCheckedChange={setOn} error={s === 'error' ? errorText : undefined} />}
        </States>
        <U.Switch label="Off" checked={false} onCheckedChange={noop} />
      </Block>
      <Block title="Segmented control">
        <FieldStates label="Theme">
          {(s) => (
            <U.SegmentedControl
              {...common(s)}
              options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
              value={segment}
              onValueChange={setSegment}
            />
          )}
        </FieldStates>
        <Case label="160 px container, four options">
          <div className="w-40">
            <U.SegmentedControl
              aria-label="Product status"
              options={[{ value: 'a', label: 'Not needed' }, { value: 'b', label: 'Awaiting' }, { value: 'c', label: 'Received' }, { value: 'd', label: 'Returned' }]}
              value="a"
              onValueChange={noop}
            />
          </div>
        </Case>
      </Block>
    </>
  )
}

function Dates() {
  const [date, setDate] = useState<string | null>('2026-12-17')
  const [range, setRange] = useState<U.DateRange>({ from: '2026-12-07', to: '2026-12-13' })
  const common = (s: State) => ({ 'data-force': force(s), disabled: s === 'disabled' })
  return (
    <>
      <Block title="Date picker">
        <FieldStates label="Delivery due">{(s) => <U.DatePicker {...common(s)} value={date} onValueChange={setDate} />}</FieldStates>
        <U.Field label="Empty">
          <U.DatePicker value={null} onValueChange={setDate} />
        </U.Field>
        <Case label="popover content (laptop)">
          <div className="rounded-card hair border-line bg-surface p-2 shadow-float">
            <U.DatePickerPanel value={date} onSelect={setDate} />
          </div>
        </Case>
        <Case label="day states: hover 8, pressed 9, focus 10">
          <U.Card>
            <U.Calendar selected="2026-12-17" onSelect={noop} forceDays={{ '2026-12-08': 'hover', '2026-12-09': 'pressed', '2026-12-10': 'focus' }} />
          </U.Card>
        </Case>
        <Case label="bottom sheet content (phone)">
          <U.SheetSurface heading="Delivery due">
            <U.DatePickerPanel value={date} onSelect={setDate} />
          </U.SheetSurface>
        </Case>
      </Block>
      <Block title="Date range picker">
        <FieldStates label="Report range">{(s) => <U.DateRangePicker {...common(s)} value={range} onValueChange={setRange} />}</FieldStates>
        <Case label="open">
          <div className="rounded-card hair border-line bg-surface p-2 shadow-float">
            <U.DateRangePanel value={range} onValueChange={setRange} />
          </div>
        </Case>
      </Block>
    </>
  )
}

function FilesAndNumbers() {
  const [file, setFile] = useState<{ name: string; size: number } | null>(null)
  const [delivered, setDelivered] = useState(3)
  const toast = U.useToast()
  const sample = { name: 'eid-script-v2.pdf', size: 482_000 }
  return (
    <>
      <Block title="File upload">
        <FieldStates label="Script file">
          {(s) => (
            <U.FileUpload
              data-force={force(s)}
              disabled={s === 'disabled'}
              file={file}
              onFileChange={setFile}
              onReject={(message) => toast({ kind: 'error', message })}
            />
          )}
        </FieldStates>
        <div className="grid grid-cols-2 items-start gap-3">
          <Case label="loading (progress)">
            <U.FileChip {...sample} progress={60} onRemove={noop} />
          </Case>
          <Case label="file chip">
            <U.FileChip {...sample} onRemove={noop} />
          </Case>
          <Case label="chip disabled">
            <U.FileChip {...sample} onRemove={noop} disabled />
          </Case>
          <Case label="chip error">
            <U.FileChip {...sample} onRemove={noop} invalid />
          </Case>
        </div>
      </Block>
      <Block title="Stepper">
        <FieldStates label="Ads delivered" states={[...withError, 'loading']}>
          {(s) => (
            <U.Stepper label="Ads delivered" data-force={force(s)} disabled={s === 'disabled'} loading={s === 'loading'} value={delivered} max={5} onValueChange={setDelivered} />
          )}
        </FieldStates>
        <U.Stepper label="At the cap" value={5} max={5} onValueChange={noop} />
      </Block>
    </>
  )
}

function Overlays() {
  const [dialog, setDialog] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const toast = U.useToast()
  const menu: U.MenuItem[] = [
    { label: 'Edit', icon: Pencil, onSelect: noop },
    { label: 'Delete', icon: Trash2, onSelect: () => setConfirm(true), destructive: true },
  ]
  const footer = (
    <>
      <U.Button variant="ghost">Cancel</U.Button>
      <U.Button variant="primary">Save</U.Button>
    </>
  )
  return (
    <>
      <Block title="Live triggers">
        <div className="flex flex-wrap gap-2">
          <U.Button onClick={() => setDialog(true)}>Open dialog</U.Button>
          <U.Button onClick={() => setSheet(true)}>Open bottom sheet</U.Button>
          <U.Button onClick={() => setConfirm(true)}>Open confirm</U.Button>
          <U.DropdownMenu trigger={<U.IconButton icon={MoreHorizontal} label="Row actions" />} items={menu} />
          <U.Popover label="About balance" trigger={<U.Button>Open popover</U.Button>}>
            Balance is net price minus payments.
          </U.Popover>
          <U.Tooltip content="Edit project">
            <U.IconButton icon={Pencil} label="Edit project" />
          </U.Tooltip>
          <U.Button onClick={() => toast({ kind: 'success', message: 'Payment saved' })}>Success toast</U.Button>
          <U.Button onClick={() => toast({ kind: 'error', message: 'Could not save' })}>Error toast</U.Button>
          <U.Button onClick={() => toast({ kind: 'undo', message: 'Marked delivered', onUndo: noop })}>Undo toast</U.Button>
        </div>
        <U.Dialog open={dialog} onOpenChange={setDialog} title="Edit project" footer={footer}>
          <U.Field label="Title">
            <U.TextInput placeholder="Eid campaign" />
          </U.Field>
        </U.Dialog>
        <U.BottomSheet open={sheet} onOpenChange={setSheet} title="Add payment" footer={footer}>
          <U.Field label="Amount">
            <U.AmountInput value={25000} onValueChange={noop} />
          </U.Field>
        </U.BottomSheet>
        <U.ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Delete this project?"
          description="Its scripts, payments and revisions are deleted too."
          confirmLabel="Delete"
          destructive
          onConfirm={() => setConfirm(false)}
        />
      </Block>
      <Block title="Dialog">
        <U.DialogSurface heading="Edit project" description="Only this section changes." footer={footer}>
          <U.Field label="Title">
            <U.TextInput placeholder="Eid campaign" />
          </U.Field>
        </U.DialogSurface>
      </Block>
      <Block title="Bottom sheet">
        <U.SheetSurface heading="Add payment" footer={footer}>
          <U.Field label="Amount">
            <U.AmountInput value={25000} onValueChange={noop} />
          </U.Field>
        </U.SheetSurface>
      </Block>
      <Block title="Confirm dialog">
        <States states={['default', 'loading', 'error']} wide>
          {(s) => (
            <U.DialogSurface
              heading="Delete this project?"
              description="Its scripts, payments and revisions are deleted too."
              footer={
                <>
                  {s === 'error' && <p className="m-0 w-full text-secondary text-danger">Could not delete. Try again.</p>}
                  <U.Button variant="ghost" disabled={s === 'loading'}>
                    Cancel
                  </U.Button>
                  <U.Button variant="destructive" loading={s === 'loading'}>
                    Delete
                  </U.Button>
                </>
              }
            />
          )}
        </States>
      </Block>
      <Block title="Dropdown menu (open)">
        <StaticMenu>
          {interactive.map((s) => (
            <div key={s} className={U.menuItemClass()} data-force={force(s)} data-disabled={s === 'disabled' ? '' : undefined}>
              <Pencil size={18} strokeWidth={1.75} />
              Edit ({s})
            </div>
          ))}
          <div className={U.menuItemClass(true)}>
            <Trash2 size={18} strokeWidth={1.75} />
            Delete (destructive)
          </div>
        </StaticMenu>
      </Block>
      <Block title="Popover and tooltip (open)">
        <div className={U.popoverClass}>Balance is net price minus payments.</div>
        <span className={`${U.tooltipClass} self-start`}>Edit project</span>
      </Block>
      <Block title="Toast">
        <U.ToastSurface kind="success" message="Payment saved" close={<U.IconButton icon={Plus} label="Dismiss" className="rotate-45" />} />
        <U.ToastSurface kind="error" message="Could not save. Check your connection." />
        <U.ToastSurface kind="undo" message="Marked delivered" action={<U.Button size="sm" variant="ghost">Undo</U.Button>} />
      </Block>
    </>
  )
}

function Navigation() {
  const [tab, setTab] = useState('open')
  const [filters, setFilters] = useState(['delivery'])
  const items = U.navItems.map((item, i) => ({
    ...item,
    force: [undefined, undefined, 'hover', 'pressed', 'focus'][i],
    disabled: false,
  }))
  const disabledItems = U.navItems.map((item, i) => ({ ...item, disabled: i === 3 }))
  return (
    <>
      <Block title="Tab bar">
        <Case label="default, active (Clients), hover, pressed, focus">
          <U.TabBar activePath="/clients" items={items} />
        </Case>
        <Case label="disabled (Reports)">
          <U.TabBar activePath="/" items={disabledItems} />
        </Case>
      </Block>
      <Block title="Sidebar">
        <div className="grid grid-cols-2 gap-3">
          <Case label="active, hover, pressed, focus">
            <U.Sidebar activePath="/clients" items={items} className="!w-full" />
          </Case>
          <Case label="disabled (Reports)">
            <U.Sidebar activePath="/" items={disabledItems} className="!w-full" />
          </Case>
        </div>
      </Block>
      <Block title="Page header with back button">
        {interactive.slice(0, 4).map((s) => (
          <Case key={s} label={s}>
            <U.PageHeader title="Eid campaign" backTo="/dev/ui" data-force={force(s)} actions={<U.IconButton icon={MoreHorizontal} label="More" />} />
          </Case>
        ))}
      </Block>
      <Block title="Tabs">
        <U.Tabs
          label="Revisions"
          value={tab}
          onValueChange={setTab}
          items={[
            { value: 'open', label: 'Open', content: <span className="text-body">Open revisions</span> },
            { value: 'done', label: 'Hover', content: <span className="text-body">Done revisions</span>, force: 'hover' },
            { value: 'p', label: 'Pressed', content: null, force: 'pressed' },
            { value: 'f', label: 'Focus', content: null, force: 'focus' },
            { value: 'd', label: 'Disabled', content: null, disabled: true },
          ]}
        />
      </Block>
      <Block title="Filter chips (with counts)">
        <U.FilterChips
          aria-label="Reminder filters"
          value={filters}
          onValueChange={setFilters}
          options={[
            { value: 'delivery', label: 'Delivery due', count: 3 },
            { value: 'payment', label: 'Hover', count: 5, force: 'hover' },
            { value: 'product', label: 'Pressed', count: 1, force: 'pressed' },
            { value: 'follow', label: 'Focus', count: 2, force: 'focus' },
            { value: 'shoot', label: 'Disabled', count: 0, disabled: true },
          ]}
        />
      </Block>
    </>
  )
}

function Display() {
  const counts = [
    { label: 'Deliveries', count: 3, to: '/dev/ui' },
    { label: 'Overdue', count: 1, to: '/dev/ui' },
    { label: 'Payments', count: 5, to: '/dev/ui' },
  ]
  return (
    <>
      <Block title="Card">
        <States states={['default', 'hover', 'pressed', 'focus']}>
          {(s) => (
            <U.Card to="/dev/ui" data-force={force(s)}>
              <p className="m-0 text-row">Eid campaign</p>
              <p className="m-0 text-secondary text-muted">Khan Foods</p>
            </U.Card>
          )}
        </States>
      </Block>
      <Block title="Ink Today card">
        <U.TodayCard counts={counts} />
        <U.TodayCard counts={counts.map((c, i) => ({ ...c, force: ['hover', 'pressed', 'focus'][i] }))} />
        <U.TodayCard counts={counts} loading />
      </Block>
      <Block title="Stat tile">
        <States states={['default', 'hover', 'pressed', 'focus', 'loading']}>
          {(s) => <U.StatTile label="Collected" value="Rs 450,000" hint="This month" to="/dev/ui" data-force={force(s)} loading={s === 'loading'} />}
        </States>
      </Block>
      <Block title="List row">
        <div>
          {interactive.map((s, i) => (
            <U.ListRow
              key={s}
              to="/dev/ui"
              data-force={force(s)}
              disabled={s === 'disabled'}
              leading={<U.Avatar name="Ayesha Khan" />}
              title={`Ayesha Khan (${s})`}
              status={(['danger', 'info', 'success', 'neutral', 'neutral'] as const)[i]}
              statusLabel={['Overdue', 'Payment pending', 'Paid', 'Refused', 'Cancelled'][i]}
              secondary="Khan Foods"
              trailing={<U.IconButton icon={MoreHorizontal} label="Row actions" />}
            />
          ))}
        </div>
      </Block>
      <Block title="Stage pill">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(U.stages) as U.ProjectStage[]).map((stage) => (
            <U.StagePill key={stage} stage={stage} />
          ))}
        </div>
        <States states={interactive}>{(s) => <U.StagePill stage="accepted" onClick={noop} data-force={force(s)} disabled={s === 'disabled'} />}</States>
      </Block>
      <Block title="Payment status pill">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(U.paymentStatuses) as U.PaymentStatus[]).map((status) => (
            <U.PaymentStatusPill key={status} status={status} />
          ))}
        </div>
      </Block>
      <Block title="Avatar, progress, divider">
        <div className="flex items-center gap-3">
          <U.Avatar name="Ayesha Khan" />
          <U.Avatar name="Bilal" size="lg" />
        </div>
        <U.Progress value={3} max={5} label="ads delivered" />
        <U.Progress value={5} max={5} label="ads delivered" />
        <U.Divider />
      </Block>
    </>
  )
}

function StageTwo() {
  const [n, setN] = useState(4)
  const rows = [
    { id: 'a', name: 'Ayesha Khan', business: 'Khan Foods', balance: 45000 },
    { id: 'b', name: 'Bilal Ahmed', business: 'Ahmed Motors', balance: 0 },
    { id: 'c', name: 'Sana Malik', business: 'Malik Textiles', balance: 12500 },
  ]
  const states = ['default', 'hover', 'pressed', 'focus', 'disabled'] as const
  return (
    <>
      <Block title="Link button and icon link">
        <States states={[...states]}>
          {(s) => (
            <div className="flex gap-2">
              <U.LinkButton icon={Phone} href="tel:+923191234567" data-force={force(s)} aria-disabled={s === 'disabled' || undefined}>
                Call
              </U.LinkButton>
              <U.IconLink icon={MessageCircle} label="WhatsApp" href="https://wa.me/923191234567" data-force={force(s)} aria-disabled={s === 'disabled' || undefined} />
            </div>
          )}
        </States>
      </Block>
      <Block title="Floating + button">
        <States states={[...states]}>
          {(s) => <U.FloatingButton label="New" data-force={force(s)} disabled={s === 'disabled'} />}
        </States>
      </Block>
      <Block title="Offline banner">
        <U.Banner text="You're offline. Changes won't save until you're back online." />
      </Block>
      <Block title="Data table (laptop lists): default, hover, pressed rows">
        <U.DataTable
          label="Example clients"
          rows={rows}
          rowKey={(r) => r.id}
          rowHref={() => '/dev/ui'}
          forceRow={{ b: 'hover', c: 'pressed' }}
          columns={[
            { key: 'name', header: 'Name', cell: (r) => r.name },
            { key: 'business', header: 'Business', cell: (r) => r.business, wide: true },
            { key: 'balance', header: 'Balance due', align: 'right', cell: (r) => (r.balance ? <U.BalanceBadge amount={r.balance} /> : '–') },
          ]}
        />
      </Block>
      <Block title="Section and detail list">
        <U.Section title="Requirement" action={<U.Button size="sm" variant="ghost" icon={Pencil}>Edit</U.Button>}>
          <U.DetailList items={[{ label: 'Package', value: 'Custom' }, { label: 'Ads', value: 3 }, { label: 'Duration', value: null }]} />
          <U.TagList label="Ad types" tags={['Reel', 'Story']} />
        </U.Section>
      </Block>
      <Block title="Balance badge, save status, clamped text">
        <div className="flex flex-wrap items-center gap-4">
          <U.BalanceBadge amount={45000} />
          <U.SaveStatus state="saving" />
          <U.SaveStatus state="saved" />
          <U.SaveStatus state="error" />
        </div>
        <U.ClampText text={'Opening shot of the storefront.\nCut to the product on the counter.\nVoice over: the offer.\nClosing card with the address.'} />
      </Block>
      <Block title="Stepper without a cap, file chip that opens">
        <U.Stepper label="Ads delivered" value={n} onValueChange={setN} format={(v) => `${v} delivered`} />
        <U.FileChip name="eid-script-v2.pdf" onOpen={noop} />
        <U.FileChip name="eid-script-v2.pdf" onOpen={noop} loading />
      </Block>
      <Block title="List row with a badge">
        <div>
          <U.ListRow to="/dev/ui" leading={<U.Avatar name="Ayesha Khan" />} title="Ayesha Khan" secondary="Khan Foods · 2 active projects" badge={<U.BalanceBadge amount={45000} />} trailing={<U.IconLink icon={Phone} label="Call" href="tel:+923191234567" />} />
        </div>
      </Block>
      <Block title="Menu with a checked item">
        <StaticMenu>
          <div className={U.menuItemClass()}>Last activity (current)</div>
          <div className={U.menuItemClass()}>Name A–Z</div>
        </StaticMenu>
      </Block>
    </>
  )
}

function Layouts() {
  const [open, setOpen] = useState(false)
  const [seconds, setSeconds] = useState('30')
  const footer = (
    <>
      <U.Button variant="ghost">Cancel</U.Button>
      <U.Button variant="primary">Save</U.Button>
    </>
  )
  const fields = (
    <FormSection title="Dates">
      <FieldRow>
        <U.Field label="Shoot">
          <U.DatePicker value="2026-12-20" onValueChange={noop} />
        </U.Field>
        <U.Field label="Delivery due" helper="Shown on reminders">
          <U.DatePicker value={null} onValueChange={noop} />
        </U.Field>
      </FieldRow>
    </FormSection>
  )
  return (
    <>
      <Block title="Page: breadcrumb, title, actions">
        <Page title="Eid campaign" breadcrumb={[{ label: 'Clients', to: '/dev/ui' }, { label: 'Ayesha Khan', to: '/dev/ui?client' }]} actions={<U.IconButton icon={MoreHorizontal} label="Page actions" />} />
      </Block>
      <Block title="Grid: main 8, side 4">
        <Grid>
          <Main>
            <div className="rounded-card hair border-line bg-surface p-3 text-secondary">Main</div>
          </Main>
          <Side>
            <div className="rounded-card hair border-line bg-surface p-3 text-secondary">Side</div>
          </Side>
        </Grid>
      </Block>
      <Block title="Card and card header">
        <LayoutCard title="Scripts" count={2} actions={<U.Button size="sm" variant="ghost" icon={Plus}>Add</U.Button>} menu={[{ label: 'Edit price', icon: Pencil, onSelect: noop }]}>
          <p className="m-0 text-body">Card body.</p>
        </LayoutCard>
        <LayoutCard title="Revisions">
          <InlineEmpty text="No revisions" />
        </LayoutCard>
      </Block>
      <Block title="Stage track: laptop, compact, ended">
        <StageTrack stage="accepted" compact={false} />
        <StageTrack stage="accepted" compact />
        <StageTrack stage="refused" />
      </Block>
      <Block title="Key figures">
        <KeyFigures
          items={[
            { label: 'Total', value: 'Rs 95,000' },
            { label: 'Paid', value: 'Rs 25,000' },
            { label: 'Balance', value: 'Rs 70,000', note: <U.PaymentStatusPill status="advance_paid" /> },
            { label: 'Delivery due', value: '31 Dec 2026', note: 'in 14 days' },
          ]}
        />
      </Block>
      <Block title="Drawer (laptop), with form sections and field rows">
        <U.Button className="self-start" onClick={() => setOpen(true)}>Open form overlay</U.Button>
        <div className="h-96 overflow-hidden rounded-card">
          <DrawerSurface heading="Schedule" close={<U.IconButton icon={Plus} label="Close" className="rotate-45" />} footer={footer}>
            {fields}
          </DrawerSurface>
        </div>
        <FormOverlay open={open} onOpenChange={setOpen} title="Schedule" footer={footer}>
          {fields}
        </FormOverlay>
      </Block>
      <Block title="Duration input">
        <FieldStates label="Duration of each ad">
          {(s) => <U.DurationInput shortcuts={s === 'default'} data-force={force(s)} disabled={s === 'disabled'} value={seconds} onValueChange={setSeconds} />}
        </FieldStates>
      </Block>
    </>
  )
}

function StageThree() {
  const [month, setMonth] = useState(0)
  const [ticked, setTicked] = useState(true)
  const [open, setOpen] = useState(false)
  const contact = (
    <>
      <U.IconLink icon={MessageCircle} label="WhatsApp" href="https://wa.me/923191234567" />
      <U.IconLink icon={Phone} label="Call" href="tel:+923191234567" />
    </>
  )
  const done = <U.Button size="sm">Mark done</U.Button>
  const reminder = (layout: 'row' | 'card', tone: U.Status, force?: string) => (
    <U.ReminderRow
      layout={layout}
      tone={tone}
      client="Ayesha Khan"
      clientTo="/dev/ui"
      project="Eid campaign"
      projectTo="/dev/ui?p"
      label={tone === 'danger' ? 'Delivery due' : 'Rs 65,000 pending'}
      relative={tone === 'danger' ? '2 days late' : 'Tomorrow'}
      late={tone === 'danger'}
      contact={contact}
      markDone={done}
      data-force={force}
    />
  )
  return (
    <>
      <Block title="Reminder row (laptop) and card (phone)">
        <ul className="m-0 list-none rounded-card hair border-line bg-surface px-3 py-0">
          {reminder('row', 'danger')}
          {reminder('row', 'info', 'focus')}
        </ul>
        <ul className="m-0 max-w-sm list-none rounded-card hair border-line bg-surface px-3 py-0">
          {reminder('card', 'danger')}
          {reminder('card', 'info', 'hover')}
        </ul>
      </Block>
      <Block title="Month switcher: next off at the current month">
        <U.MonthSwitcher label={month ? 'November 2026' : 'December 2026'} onPrevious={() => setMonth(1)} onNext={() => setMonth(0)} nextBlocked={month ? undefined : 'this is the current month'} />
      </Block>
      <Block title="Today card with second line">
        <U.TodayCard
          counts={[{ label: 'Deliveries today', count: 2, to: '/dev/ui' }, { label: 'Overdue', count: 4, to: '/dev/ui?o' }, { label: 'Payments pending', count: 3, to: '/dev/ui?p' }]}
          secondary={[{ label: '2 follow-ups due', to: '/dev/ui?f' }, { label: '1 shoot today', to: '/dev/ui?s' }]}
        />
      </Block>
      <Block title="Stat tile with a 'now' tag">
        <U.StatTile label="Outstanding" tag="now" value="Rs 120,000" />
      </Block>
      <Block title="Confirm with options">
        <U.Button className="self-start" onClick={() => setOpen(true)}>Open confirm with options</U.Button>
        <U.DialogSurface heading="Mark as delivered?" description="Delivered today." body={<U.Checkbox label="Mark all ads delivered" checked={ticked} onCheckedChange={setTicked} />} footer={<U.Button variant="primary">Mark delivered</U.Button>} />
        <U.ConfirmDialog open={open} onOpenChange={setOpen} title="Mark as delivered?" description="Delivered today." confirmLabel="Mark delivered" onConfirm={() => setOpen(false)}>
          <U.Checkbox label="Move stage to Delivered" checked={ticked} onCheckedChange={setTicked} />
        </U.ConfirmDialog>
      </Block>
    </>
  )
}

function StatesSection() {
  const action = (
    <U.Button variant="primary" icon={Plus}>
      New client
    </U.Button>
  )
  return (
    <>
      <Block title="Skeletons: list rows, cards, stats">
        <U.SkeletonRows rows={2} />
        <U.SkeletonCard />
        <U.SkeletonStats />
      </Block>
      <Block title="Empty state">
        <U.EmptyState icon={Inbox} text="No clients yet." action={action} />
        <U.EmptyState icon={CircleDollarSign} text="No payments recorded." />
      </Block>
      <Block title="Inline error with retry">
        <U.InlineError message="Could not load payments." onRetry={noop} />
        <U.InlineError message="Retrying now." onRetry={noop} retrying />
      </Block>
      <Block title="Full-page error">
        <div className="rounded-card hair border-line [&>div]:min-h-64">
          <U.FullPageError title="Something went wrong" message="The page could not be shown." onRetry={noop} />
        </div>
      </Block>
      <Block title="Spinner (only inside buttons)">
        <div className="flex gap-2">
          <U.Button variant="primary" loading>
            Saving
          </U.Button>
          <U.Button loading>Loading</U.Button>
        </div>
      </Block>
    </>
  )
}

function StageFour() {
  const actions = { onCreate: noop, onCancel: noop, onDownload: noop }
  const ready = { status: 'ready', name: 'Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf', size: 48213 } as const
  const error = { status: 'error', message: "Couldn't create the report. Check your connection and try again." } as const
  return (
    <>
      <Block title="Export: create (default, hover, pressed, focus, disabled)">
        <States states={['default', 'hover', 'pressed', 'focus', 'disabled']}>
          {(s) => <U.ExportPanel {...actions} state={{ status: 'idle' }} label="Create report" primary disabled={s === 'disabled'} data-force={force(s)} />}
        </States>
      </Block>
      <Block title="Export: working, slow with Cancel">
        <U.ExportPanel {...actions} state={{ status: 'working', slow: false }} label="Create report" primary />
        <U.ExportPanel {...actions} state={{ status: 'working', slow: true }} label="Export everything" />
      </Block>
      <Block title="Export: ready with and without Share, error">
        <U.ExportPanel {...actions} state={ready} onShare={noop} label="Create report" primary />
        <U.ExportPanel {...actions} state={ready} label="Create report" primary />
        <U.ExportPanel {...actions} state={error} label="Create report" primary />
      </Block>
    </>
  )
}

function StageFive() {
  const actions = { onCreate: noop, onCancel: noop }
  const ready = { status: 'ready', name: 'Bkodyssey-Report-2026-12-01_to_2026-12-31.pdf', size: 48213 } as const
  return (
    <>
      <Block title="Offline and unreachable notices">
        <U.Banner text="You're offline. Changes won't save until you're back online." />
        <U.Banner icon={DatabaseZap} text={UNREACHABLE_MESSAGE} />
      </Block>
      <Block title="Update ready (a toast that stays)">
        <U.ToastSurface kind="update" message="A new version is ready." action={<U.Button size="sm" variant="ghost">Reload</U.Button>} />
      </Block>
      <Block title="Export in the iPhone home-screen app: share only, or neither">
        <U.ExportPanel {...actions} state={ready} onShare={noop} label="Create report" primary />
        <U.ExportPanel {...actions} state={ready} notice={NO_SHARE_MESSAGE} label="Create report" primary />
      </Block>
      <Block title="Not found">
        <Missing title="Project not found" text="This project doesn't exist. It may have been deleted." to="/dev/ui" label="Back to clients" />
      </Block>
      <Block title="App crash">
        <div className="rounded-card hair border-line [&>div]:min-h-64">
          <U.FullPageError title="Something went wrong" message="Reload the app to continue." retryLabel="Reload" onRetry={noop} />
        </div>
      </Block>
      <Block title="Figures shrink to one line">
        <div className="w-36">
          <U.StatTile label="Collected" value="Rs 12,345,678" />
        </div>
      </Block>
    </>
  )
}

function StageFiveFive() {
  return (
    <>
      {(['available', 'ios', 'installed', 'hidden'] as const).map((state) => (
        <Block key={state} title={`Install app: ${state}`}>
          <LayoutCard title="Install app">
            {state === 'hidden' ? <p className="m-0 text-secondary text-muted">The whole card is left out.</p> : <U.InstallPanel state={state} onInstall={noop} />}
          </LayoutCard>
        </Block>
      ))}
    </>
  )
}

function StageSix() {
  const [lines, setLines] = useState(() => U.toLines(['Script development', 'Video editing']))
  const [picked, setPicked] = useState<string | null>('a')
  return (
    <>
      <Block title="List editor: add, remove, reorder">
        <U.ListEditor lines={lines} onChange={setLines} noun="Point" addLabel="Add point" />
      </Block>
      <Block title="Project picker: chosen, choosable, not yet">
        <ProjectPicker
          value={picked}
          onSelect={setPicked}
          projects={[
            { id: 'a', title: 'Eid campaign', detail: 'Rs 50,000 · 10 ads', billable: true },
            { id: 'b', title: 'Winter offer', detail: 'Rs 20,000 · 4 ads', billable: true },
            { id: 'c', title: 'New menu', detail: '', billable: false },
          ]}
        />
      </Block>
      <Block title="Void pill">
        <div>
          <VoidPill />
        </div>
      </Block>
      <Block title="Invoice preview, void">
        <InvoicePreview invoice={{ ...matchInvoice(), status: 'void' }} />
      </Block>
    </>
  )
}

const sections: Array<[string, () => ReactNode]> = [
  ['Buttons', Buttons],
  ['Text entry', TextEntry],
  ['Choosing', Choosing],
  ['Dates', Dates],
  ['Files and numbers', FilesAndNumbers],
  ['Overlays', Overlays],
  ['Navigation', Navigation],
  ['Display', Display],
  ['Stage 2', StageTwo],
  ['Layouts', Layouts],
  ['Stage 3', StageThree],
  ['Stage 4', StageFour],
  ['Stage 5', StageFive],
  ['Stage 5.5', StageFiveFive],
  ['Stage 6', StageSix],
  ['States', StatesSection],
]

function Panel({ theme, Content }: { theme: 'light' | 'dark'; Content: () => ReactNode }) {
  const [element, setElement] = useState<HTMLDivElement | null>(null)
  return (
    <div ref={setElement} data-theme={theme} className="min-w-0 rounded-card hair border-line bg-bg p-4">
      <p className="m-0 pb-3 text-label text-muted">{theme}</p>
      <U.PortalContext.Provider value={element ?? undefined}>
        <U.ToastProvider>
          <div className="flex flex-col gap-6">
            <Content />
          </div>
        </U.ToastProvider>
      </U.PortalContext.Provider>
    </div>
  )
}

export default function DevUi() {
  useDocumentTitle('Components')
  return (
    <main className="mx-auto max-w-[1440px] p-4">
      <U.PageHeader title="Components" />
      <nav className="flex flex-wrap gap-3 py-2">
        {sections.map(([name]) => (
          <a key={name} href={`#${name}`} className="text-secondary text-info">
            {name}
          </a>
        ))}
      </nav>
      {sections.map(([name, Content]) => (
        <section key={name} id={name} className="pt-6">
          <h2 className="m-0 pb-2 text-title">{name}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <Panel theme="light" Content={Content} />
            <Panel theme="dark" Content={Content} />
          </div>
        </section>
      ))}
    </main>
  )
}
