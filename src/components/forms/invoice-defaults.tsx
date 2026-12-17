// Settings → Invoice defaults. New invoices copy these; existing ones don't change.
import { useState, type FormEvent } from 'react'
import type { Settings } from '../../lib/queries/settings'
import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import { Button, Field, ListEditor, Textarea, TextInput, toLines, useToast } from '../ui'
import { useUnsaved } from './unsaved'

const fields = [
  ['invoice_brand_name', 'Brand name', 'input'],
  ['invoice_tagline', 'Tagline', 'input'],
  ['invoice_responsibility', "Client's responsibility", 'textarea'],
  ['invoice_payment_method', 'Payment method', 'input'],
  ['invoice_account_name', 'Account name', 'input'],
  ['invoice_account_number', 'Account number', 'input'],
  ['invoice_footer', 'Invoice footer', 'textarea'],
] as const
type Name = (typeof fields)[number][0]
export type InvoiceDefaultsPatch = Record<Name, string | null> & { invoice_includes: string[] }

export function InvoiceDefaultsForm({ settings, save, saving }: { settings: Settings; save: (patch: InvoiceDefaultsPatch) => Promise<unknown>; saving: boolean }) {
  const online = useOnline()
  const toast = useToast()
  const stored = () => Object.fromEntries(fields.map(([name]) => [name, settings[name] ?? ''])) as Record<Name, string>
  const [text, setText] = useState(stored)
  const [includes, setIncludes] = useState(() => toLines(settings.invoice_includes ?? []))
  const snapshot = (values: Record<Name, string>, lines: string[]) => JSON.stringify([fields.map(([name]) => values[name]), lines])
  const [baseline, setBaseline] = useState(() => snapshot(stored(), settings.invoice_includes ?? []))
  const dirty = snapshot(text, includes.map((l) => l.text)) !== baseline
  useUnsaved(dirty)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const lines = includes.map((l) => l.text.trim()).filter(Boolean)
    const patch = { ...Object.fromEntries(fields.map(([name]) => [name, text[name].trim() || null])), invoice_includes: lines } as InvoiceDefaultsPatch
    try {
      await save(patch)
      setIncludes(toLines(lines))
      setBaseline(snapshot(text, lines))
      toast({ kind: 'success', message: 'Invoice defaults saved' })
    } catch {
      // Already shown as a toast.
    }
  }

  const control = ([name, label, kind]: (typeof fields)[number]) => (
    <Field key={name} label={label}>
      {kind === 'input' ? (
        <TextInput autoComplete="off" value={text[name]} onChange={(e) => setText({ ...text, [name]: e.target.value })} />
      ) : (
        <Textarea rows={2} value={text[name]} onChange={(e) => setText({ ...text, [name]: e.target.value })} />
      )}
    </Field>
  )

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <p className="m-0 text-secondary text-muted">Changes apply to new invoices only.</p>
      {fields.slice(0, 2).map(control)}
      <div className="flex flex-col gap-1.5">
        <p className="m-0 text-formlabel text-muted">Package includes</p>
        <ListEditor lines={includes} onChange={setIncludes} noun="Default point" addLabel="Add point" />
      </div>
      {fields.slice(2).map(control)}
      <Button type="submit" className="self-start" disabled={!online || !dirty} loading={saving} title={online ? undefined : OFFLINE_REASON}>
        Save
      </Button>
    </form>
  )
}
