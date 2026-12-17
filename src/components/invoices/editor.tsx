// New and edit invoice: a full page. The form on the left, a live preview beside it on
// laptop and behind a button on phones.
import { Eye, Plus } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { fromProject, projectTotal, type InvoiceDefaults } from '../../lib/invoices/from-project'
import { amountOf, canPrint, pkr, subtotalOf, totalOf, type InvoiceDoc } from '../../lib/invoices/model'
import { formatRs } from '../../lib/format'
import { leaveOverlays } from '../../lib/overlays'
import { projectTitle } from '../../lib/project-rules'
import { useProjectAds } from '../../lib/queries/ads'
import { useClient, useClientOptions } from '../../lib/queries/clients'
import { useSaveInvoice } from '../../lib/queries/invoices'
import { usePackages } from '../../lib/queries/packages'
import { useClientProjects, useProject } from '../../lib/queries/projects'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import { useToday } from '../../lib/useToday'
import { useUnsaved } from '../forms/unsaved'
import { Card } from '../layout/card'
import { AmountInput, BottomSheet, Button, Combobox, DatePicker, Field, ListEditor, SegmentedControl, SortableList, Textarea, TextInput, toLines, useToast, type Line } from '../ui'
import { InvoicePreview } from './preview'
import { ProjectPicker } from './project-picker'

type ItemDraft = { key: string; description: string; details: string; qty: string; rate: number | null }
type Draft = Omit<InvoiceDoc, 'items' | 'includes' | 'discount' | 'number' | 'status'> & { items: ItemDraft[]; includes: Line[]; discount: number | null }

const newItem = (item?: Partial<InvoiceDoc['items'][number]>): ItemDraft => ({
  key: crypto.randomUUID(),
  description: item?.description ?? '',
  details: item?.details ?? '',
  qty: String(item?.qty ?? 1),
  rate: item?.rate ?? null,
})
const toDraft = ({ items, includes, number: _number, status: _status, ...rest }: InvoiceDoc): Draft => ({ ...rest, items: items.map(newItem), includes: toLines(includes) })
const toDoc = (draft: Draft, number: string): InvoiceDoc => ({
  ...draft,
  number,
  status: 'issued',
  items: draft.items.map((i) => ({ description: i.description, details: i.details, qty: Number(i.qty) || 0, rate: i.rate ?? 0 })),
  includes: draft.includes.map((l) => l.text),
  discount: draft.discount ?? 0,
})
// Row keys are new each time, so they don't count as a change.
const snapshot = (draft: Draft) => JSON.stringify(toDoc(draft, ''))

function problems(doc: InvoiceDoc) {
  return {
    bill_to: doc.bill_to.trim() ? undefined : 'Say who the invoice is for',
    items: !doc.items.length ? 'Add at least one item' : doc.items.some((i) => i.qty <= 0) ? 'Each item needs a quantity above zero' : undefined,
    discount: doc.discount > subtotalOf(doc.items) ? 'The discount is more than the items' : undefined,
  }
}

export type Start = 'project' | 'blank'

type Props = {
  /** The starting values: a blank invoice, or the one being edited. */
  initial: InvoiceDoc
  settings: InvoiceDefaults
  editing?: { id: string; number: string; client_id: string | null; project_id: string | null }
  /** Set when opened from a project page. */
  startProject?: string
}

export function InvoiceEditor({ initial, settings, editing, startProject }: Props) {
  const laptop = useIsLaptop()
  const online = useOnline()
  const today = useToday()
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveInvoice()
  const [draft, setDraft] = useState(() => toDraft(initial))
  const [baseline, setBaseline] = useState(() => snapshot(toDraft(initial)))
  const [start, setStart] = useState<Start>(editing && !editing.project_id ? 'blank' : 'project')
  const [clientId, setClientId] = useState<string | null>(editing?.client_id ?? null)
  const [projectId, setProjectId] = useState<string | null>(editing?.project_id ?? startProject ?? null)
  // The project whose values are already in the form.
  const [filled, setFilled] = useState<string | null>(editing?.project_id ?? null)
  const [tried, setTried] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  const clients = useClientOptions()
  const project = useProject(projectId ?? '')
  const chosenClient = clientId ?? project.data?.client_id ?? null
  const client = useClient(chosenClient ?? undefined)
  const projects = useClientProjects(chosenClient ?? undefined)
  const itemized = project.data?.ads_uniform === false
  const ads = useProjectAds(projectId ?? '', Boolean(projectId) && itemized)
  const packages = usePackages()
  const linked = start === 'project' ? projectId : null

  // Fill the form once everything about a newly chosen project has arrived.
  useEffect(() => {
    if (start !== 'project' || !projectId || filled === projectId) return
    const p = project.data
    if (!p?.is_billable || !client.data || (p.ads_uniform === false && !ads.data) || !packages.data) return
    const next = toDraft(
      fromProject({
        project: p,
        ads: ads.data ?? [],
        packageName: packages.data.find((k) => k.id === p.package_id)?.name ?? null,
        client: { name: client.data.name, business_name: client.data.business_name },
        settings,
        today,
      }),
    )
    setDraft(next)
    setBaseline(snapshot(next))
    setFilled(projectId)
  }, [start, projectId, filled, project.data, client.data, ads.data, packages.data, settings, today])

  const doc = useMemo(() => toDoc(draft, editing?.number ?? ''), [draft, editing?.number])
  const unsaved = useUnsaved(snapshot(draft) !== baseline)
  const errors = problems(doc)
  const invalid = Object.values(errors).some(Boolean)
  const set = <K extends keyof Draft>(name: K, value: Draft[K]) => setDraft((d) => ({ ...d, [name]: value }))
  const setItem = (key: string, patch: Partial<ItemDraft>) => setDraft((d) => ({ ...d, items: d.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }))

  const agreed = linked && project.data ? projectTotal(project.data) : null
  const unprintable = !canPrint([doc.bill_to, doc.brand_name, doc.tagline, doc.responsibility, doc.payment_method, doc.account_name, doc.account_number, doc.footer, ...doc.includes, ...doc.items.flatMap((i) => [i.description, i.details])].join(' '))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (invalid || !online || save.isPending) return
    const { number: _number, status: _status, ...values } = doc
    save.mutate(
      {
        id: editing?.id,
        // A blank invoice keeps the links it already had.
        values: { ...values, client_id: start === 'project' ? chosenClient : (editing?.client_id ?? null), project_id: start === 'project' ? projectId : null },
      },
      {
        onSuccess: (saved) => {
          unsaved.clear()
          toast({ kind: 'success', message: editing ? 'Invoice saved' : `Invoice ${saved.number} created` })
          leaveOverlays(() => navigate(`/invoices/${saved.id}`, { replace: true }))
        },
      },
    )
  }

  const pickable = (projects.data ?? []).map((p) => ({
    id: p.id,
    title: projectTitle(p, projects.data ?? []),
    detail: [p.net_price == null ? 'No price yet' : formatRs(p.net_price), p.ad_count ? `${p.ad_count} ads` : ''].filter(Boolean).join(' · '),
    billable: Boolean(p.is_billable),
  }))

  const form = (
    <form noValidate onSubmit={submit} className="flex min-w-0 flex-col gap-6">
      {!editing && (
        <Card title="Start from">
          <SegmentedControl
            aria-label="Start from"
            options={[
              { value: 'project' as const, label: 'From a project' },
              { value: 'blank' as const, label: 'Blank' },
            ]}
            value={start}
            onValueChange={setStart}
          />
          {start === 'project' && (
            <>
              <Field label="Client">
                <Combobox
                  options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name, detail: c.business_name ?? undefined }))}
                  value={chosenClient ?? undefined}
                  loading={clients.isPending}
                  searchPlaceholder="Search clients"
                  onSelect={(id) => {
                    setClientId(id)
                    setProjectId(null)
                    setFilled(null)
                  }}
                />
              </Field>
              {chosenClient &&
                (pickable.length ? (
                  <ProjectPicker projects={pickable} value={projectId} onSelect={setProjectId} />
                ) : (
                  <p className="m-0 text-body text-muted">{projects.isPending ? 'Loading projects…' : 'This client has no projects.'}</p>
                ))}
            </>
          )}
        </Card>
      )}

      <Card title="Bill to and date">
        <Field label="Bill to" error={tried ? errors.bill_to : undefined}>
          <TextInput autoComplete="off" value={draft.bill_to} onChange={(e) => set('bill_to', e.target.value)} />
        </Field>
        <Field label="Date">
          <DatePicker value={draft.issued_on} onValueChange={(value) => set('issued_on', value ?? today)} />
        </Field>
      </Card>

      <Card title="Items">
        <SortableList items={draft.items} onChange={(items) => set('items', items)} itemKey={(i) => i.key} name={(i) => `Item ${i + 1}`} min={1}>
          {(item, i, { handle, menu }) => (
            <div className="flex flex-col gap-4 rounded-card hair border-line p-3">
              <div className="flex items-end gap-1">
                {handle}
                <Field label="Description" className="flex-1">
                  <TextInput autoComplete="off" value={item.description} onChange={(e) => setItem(item.key, { description: e.target.value })} />
                </Field>
                {menu}
              </div>
              <Field label="Details">
                <TextInput autoComplete="off" value={item.details} onChange={(e) => setItem(item.key, { details: e.target.value })} />
              </Field>
              <div className="grid grid-cols-[5rem_1fr] items-end gap-3">
                <Field label="Qty">
                  <TextInput inputMode="decimal" autoComplete="off" value={item.qty} onChange={(e) => setItem(item.key, { qty: e.target.value.replace(/[^\d.]/g, '') })} />
                </Field>
                <Field label="Rate">
                  <AmountInput value={item.rate} onValueChange={(rate) => setItem(item.key, { rate })} />
                </Field>
              </div>
              <p className="m-0 text-row" role="status" aria-label={`Amount of item ${i + 1}`}>
                Amount {formatRs(amountOf({ qty: Number(item.qty) || 0, rate: item.rate ?? 0 }))}
              </p>
            </div>
          )}
        </SortableList>
        <Button icon={Plus} className="self-start" onClick={() => set('items', [...draft.items, newItem()])}>
          Add item
        </Button>
        {tried && errors.items && (
          <p role="alert" className="m-0 text-secondary text-danger">
            {errors.items}
          </p>
        )}
      </Card>

      <Card title="Discount">
        <Field label="Discount" error={errors.discount}>
          <AmountInput value={draft.discount} onValueChange={(value) => set('discount', value)} />
        </Field>
        <p className="m-0 text-row" role="status">
          Total {pkr(totalOf(doc))}
        </p>
        {agreed != null && Math.abs(agreed - totalOf(doc)) > 0.001 && <p className="m-0 text-secondary text-info">Project total is {formatRs(agreed)}</p>}
      </Card>

      <Card title="Package includes">
        <ListEditor lines={draft.includes} onChange={(lines) => set('includes', lines)} noun="Point" addLabel="Add point" />
      </Card>
      <Card title="Client's responsibility">
        <Field label="Text">
          <Textarea value={draft.responsibility} onChange={(e) => set('responsibility', e.target.value)} />
        </Field>
      </Card>
      <Card title="Payment details">
        <Field label="Method">
          <TextInput autoComplete="off" value={draft.payment_method} onChange={(e) => set('payment_method', e.target.value)} />
        </Field>
        <Field label="Account name">
          <TextInput autoComplete="off" value={draft.account_name} onChange={(e) => set('account_name', e.target.value)} />
        </Field>
        <Field label="Account number">
          <TextInput autoComplete="off" inputMode="numeric" value={draft.account_number} onChange={(e) => set('account_number', e.target.value)} />
        </Field>
      </Card>
      <Card title="Footer">
        <Field label="Footer text">
          <Textarea rows={2} value={draft.footer} onChange={(e) => set('footer', e.target.value)} />
        </Field>
      </Card>

      {unprintable && <p className="m-0 text-secondary text-danger">The invoice's font only has English and Western European letters. Other characters will print as "?".</p>}
      {tried && invalid && (
        <p role="alert" className="m-0 text-secondary text-danger">
          Check the fields marked above.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {!laptop && (
          <Button icon={Eye} onClick={() => setPreviewing(true)}>
            Preview
          </Button>
        )}
        <Button variant="ghost" onClick={() => navigate(editing ? `/invoices/${editing.id}` : '/invoices')}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={save.isPending} disabled={!online} title={online ? undefined : OFFLINE_REASON}>
          {editing ? 'Save invoice' : 'Create invoice'}
        </Button>
      </div>
    </form>
  )

  if (laptop) {
    return (
      <div className="grid grid-cols-12 items-start gap-6">
        <div className="col-span-7 min-w-0">{form}</div>
        <div className="sticky top-8 col-span-5 max-h-[calc(100dvh-64px)] min-w-0 overflow-y-auto">
          <InvoicePreview invoice={doc} />
        </div>
      </div>
    )
  }
  return (
    <>
      {form}
      <BottomSheet open={previewing} onOpenChange={setPreviewing} title="Preview" full>
        <InvoicePreview invoice={doc} />
      </BottomSheet>
    </>
  )
}
