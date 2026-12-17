// The body of the New project page (/projects/new).
import { useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { adsDiffer, collapseDrafts, draftsFromUniform, draftTotals, type AdDraft } from '../../lib/ads'
import { stages } from '../../lib/constants'
import { todayISO } from '../../lib/dates'
import { formatRs } from '../../lib/format'
import { stageChange } from '../../lib/project-rules'
import { useClientOptions } from '../../lib/queries/clients'
import { useCreateProject } from '../../lib/queries/projects'
import { projectSchema } from '../../lib/schemas'
import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import { Card } from '../layout/card'
import { FieldRow } from '../layout/form-section'
import { Grid } from '../layout/grid'
import { AmountInput, Button, Checkbox, Combobox, ConfirmDialog, DatePicker, Field, Select, stages as stageLabels, Textarea, TextInput, useToast } from '../ui'
import { AdsEditor } from './ads-editor'
import { ClientForm } from './client-form'
import { useSchemaForm } from './form-modal'
import { AdTypeFields, PackageField, PriceFields, UniformAdFields, usePricing, type PricingValues } from './project-fields'
import { useUnsaved } from './unsaved'

const stageOptions = stages.map((value) => ({ value, label: stageLabels[value].label }))

export function NewProjectForm({ clientId }: { clientId?: string }) {
  const navigate = useNavigate()
  const clients = useClientOptions()
  const create = useCreateProject()
  const toast = useToast()
  const online = useOnline()
  const [creatingClient, setCreatingClient] = useState(false)
  const [drafts, setDrafts] = useState<AdDraft[]>([])
  const [adsTouched, setAdsTouched] = useState(false)
  const [askUniform, setAskUniform] = useState(false)

  const form = useSchemaForm(projectSchema, {
    client_id: clientId ?? '',
    title: '',
    stage: 'inquiry',
    requirement: '',
    ad_types: [],
    platforms: [],
    ads_uniform: true,
    package_id: '',
    ad_count: '',
    ad_duration_sec: '',
    ad_unit_price: null,
    total_price: null,
    discount: null,
    deal_locked_on: null,
    delivery_due_on: null,
    shoot_on: null,
    notes: '',
  })
  const { register, control, handleSubmit, setValue, getValues, formState } = form
  const pricingForm = form as unknown as UseFormReturn<PricingValues>
  const pricing = usePricing(pricingForm)
  const unsaved = useUnsaved(formState.isDirty || adsTouched)
  const [uniform, total, discount, adTypes] = useWatch({ control, name: ['ads_uniform', 'total_price', 'discount', 'ad_types'] })
  const sum = uniform ? total : draftTotals(drafts).total
  const net = sum == null ? null : sum - (discount ?? 0)

  const toItemized = () => {
    const values = getValues()
    const count = /^\d+$/.test(values.ad_count ?? '') ? Number(values.ad_count) : null
    setDrafts(
      draftsFromUniform({
        ad_count: count,
        total_price: values.total_price ?? null,
        ad_unit_price: values.ad_unit_price ?? null,
        duration: values.ad_duration_sec ?? '',
        ad_type: values.ad_types?.[0] ?? '',
      }),
    )
    setValue('ads_uniform', false, { shouldDirty: true })
  }
  const toUniform = () => {
    const same = collapseDrafts(drafts)
    setValue('ad_count', String(same.ad_count), { shouldDirty: true })
    setValue('ad_duration_sec', same.duration, { shouldDirty: true })
    setValue('ad_unit_price', same.ad_unit_price, { shouldDirty: true })
    setValue('total_price', same.total_price, { shouldDirty: true })
    setValue('ads_uniform', true, { shouldDirty: true })
    setAskUniform(false)
  }

  const submit = handleSubmit(async (values) => {
    // A project created already accepted or delivered gets today's dates, like a stage change.
    const blank = { stage: 'inquiry' as const, deal_locked_on: values.deal_locked_on, delivered_on: null, ad_count: values.ad_count, ads_delivered: 0 }
    const patch = stageChange(blank, values.stage, todayISO()).patch
    // With one row per ad, the database works these out from the rows.
    const itemized = values.ads_uniform ? {} : { ad_count: null, ad_duration_sec: null, ad_unit_price: null, total_price: null }
    try {
      const project = await create.mutateAsync({ values: { ...values, ...patch, ...itemized }, drafts: values.ads_uniform ? undefined : drafts })
      unsaved.clear()
      toast({ kind: 'success', message: 'Project added' })
      navigate(`/projects/${project.id}`, { replace: true })
    } catch {
      // Already shown as a toast; the page keeps what was typed.
    }
  })

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <Grid className="lg:!grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Client">
            <Field label="Client" error={formState.errors.client_id?.message}>
              <Controller
                control={control}
                name="client_id"
                render={({ field }) => (
                  <Combobox
                    placeholder="Choose a client"
                    searchPlaceholder="Search clients"
                    loading={clients.isPending}
                    options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.name, detail: [c.business_name, c.phone].filter(Boolean).join(' · ') }))}
                    value={field.value}
                    onSelect={field.onChange}
                    onCreate={() => setCreatingClient(true)}
                  />
                )}
              />
            </Field>
          </Card>
          <Card title="Basics" className="!gap-5">
            <Field label="Title" helper="Like Eid campaign">
              <TextInput autoComplete="off" {...register('title')} />
            </Field>
            <Field label="Stage">
              <Controller control={control} name="stage" render={({ field }) => <Select options={stageOptions} value={field.value} onValueChange={field.onChange} />} />
            </Field>
            <Field label="Requirement" helper="What the client wants">
              <Textarea {...register('requirement')} />
            </Field>
          </Card>
          <Card title="Ads" className="!gap-5">
            <PackageField pricing={pricing} itemized={!uniform} />
            <AdTypeFields form={form as unknown as UseFormReturn<any>} />
            <Checkbox
              label="Same duration and price for every ad"
              checked={uniform}
              onCheckedChange={(on) => {
                if (!on) toItemized()
                else if (adsDiffer(drafts)) setAskUniform(true)
                else toUniform()
              }}
            />
            {uniform ? (
              <UniformAdFields form={pricingForm} countError={formState.errors.ad_count?.message} />
            ) : (
              <AdsEditor
                value={drafts}
                adTypes={adTypes}
                onChange={(next) => {
                  setDrafts(next)
                  setAdsTouched(true)
                }}
              />
            )}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Money" className="!gap-5">
            {uniform ? (
              <PriceFields form={pricingForm} pricing={pricing} />
            ) : (
              <p className="m-0 text-body">
                <span className="block text-formlabel text-muted">Total of all ads</span>
                {sum == null ? '—' : formatRs(sum)}
              </p>
            )}
            <FieldRow>
              <Field label="Discount" helper={discount != null && sum != null && discount > sum ? 'The discount is more than the price' : undefined}>
                <Controller control={control} name="discount" render={({ field }) => <AmountInput value={field.value} onValueChange={field.onChange} />} />
              </Field>
              <p className="m-0">
                <span className="block text-formlabel text-muted">Net price</span>
                <span className="text-figure">{net == null ? '—' : formatRs(net)}</span>
              </p>
            </FieldRow>
          </Card>
          <Card title="Dates" className="!gap-5">
            <FieldRow>
              {(
                [
                  ['deal_locked_on', 'Deal locked'],
                  ['delivery_due_on', 'Delivery due'],
                  ['shoot_on', 'Shoot'],
                ] as const
              ).map(([name, label]) => (
                <Field key={name} label={label}>
                  <Controller control={control} name={name} render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} />} />
                </Field>
              ))}
            </FieldRow>
          </Card>
          <Card title="Notes">
            <Field label="Notes">
              <Textarea {...register('notes')} />
            </Field>
          </Card>
        </div>
      </Grid>

      {/* Pinned above the tab bar on phone, and to the window on laptop. */}
      <div className="sticky bottom-[calc(57px+env(safe-area-inset-bottom))] z-20 -mx-4 flex flex-wrap items-center justify-end gap-2 hair-t border-line bg-bg px-4 py-3 lg:bottom-0 lg:mx-0 lg:px-0">
        {!online && <p className="m-0 mr-auto text-secondary text-info">{OFFLINE_REASON}. Saving is off until you reconnect.</p>}
        <Button variant="ghost" onClick={() => navigate(clientId ? `/clients/${clientId}` : '/clients')} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending} disabled={!online}>
          Create project
        </Button>
      </div>

      {pricing.dialogs}
      <ConfirmDialog
        open={askUniform}
        onOpenChange={setAskUniform}
        title="Use one duration and price?"
        description={`Ads have different durations or prices. Switching keeps the total (${formatRs(sum) || 'none'}) but removes the per-ad details.`}
        confirmLabel="Switch"
        onConfirm={toUniform}
      />
      {creatingClient && <ClientForm onClose={() => setCreatingClient(false)} onSaved={(id) => setValue('client_id', id, { shouldDirty: true, shouldValidate: true })} />}
    </form>
  )
}
