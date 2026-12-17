import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form'
import { labelOf, paymentKinds, paymentMethods } from '../../lib/constants'
import { todayISO } from '../../lib/dates'
import { formatDate, formatRs } from '../../lib/format'
import { useProjectInvoices } from '../../lib/queries/invoices'
import { useDeletePayment, usePayments, useSavePayment, type Payment } from '../../lib/queries/payments'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { paymentSchema, priceSchema } from '../../lib/schemas'
import { DeleteDialog } from '../forms/delete-dialog'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { PriceFields, usePricing, type PricingValues } from '../forms/project-fields'
import { Card } from '../layout/card'
import { FieldRow } from '../layout/form-section'
import { InlineEmpty } from '../layout/inline-empty'
import {
  AmountInput, Button, DatePicker, DropdownMenu, Field, IconButton, InlineError, Select, SkeletonRows, Textarea, TextInput, useToast,
} from '../ui'

const NONE = 'none'
const withNone = (list: ReadonlyArray<{ value: string; label: string }>) => [{ value: NONE, label: 'Not set' }, ...list]

type Prefill = { amount: number; kind: 'final' }

export function PaymentForm({ project, payment, prefill, onClose }: { project: Project; payment?: Payment; prefill?: Prefill; onClose: () => void }) {
  const save = useSavePayment(project)
  const toast = useToast()
  const { register, control, handleSubmit, setValue, formState } = useSchemaForm(paymentSchema, {
    amount: payment?.amount ?? prefill?.amount ?? null,
    paid_on: payment ? payment.paid_on : todayISO(),
    kind: payment?.kind ?? prefill?.kind ?? null,
    method: payment?.method ?? null,
    reference: payment?.reference ?? '',
    notes: payment?.notes ?? '',
  })
  const amount = useWatch({ control, name: 'amount' })
  // Newest first; a void invoice is never offered.
  const invoiceNumber = useProjectInvoices(project.id).data?.find((i) => i.status === 'issued')?.number
  const balance = project.balance
  const others = (project.paid_total ?? 0) - (payment?.amount ?? 0)
  const over = amount != null && project.net_price != null && others + amount > project.net_price + 0.001

  return (
    <FormModal
      title={payment ? 'Edit payment' : 'Add payment'}
      onClose={onClose}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, (values) => save.mutateAsync({ id: payment?.id, values }))}
      onSaved={() => toast({ kind: 'success', message: 'Payment saved' })}
    >
      <Field label="Amount" error={formState.errors.amount?.message} helper={over ? 'This takes the total paid above the net price' : undefined}>
        <Controller control={control} name="amount" render={({ field }) => <AmountInput value={field.value} onValueChange={field.onChange} />} />
      </Field>
      {!payment && balance != null && balance > 0 && (
        <Button
          size="sm"
          className="-mt-2 mb-2 self-start"
          onClick={() => {
            setValue('amount', balance, { shouldDirty: true, shouldValidate: true })
            setValue('kind', 'final', { shouldDirty: true })
          }}
        >
          Pay remaining balance ({formatRs(balance)})
        </Button>
      )}
      <Field label="Paid on">
        <Controller control={control} name="paid_on" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} />} />
      </Field>
      <Field label="Kind">
        <Controller
          control={control}
          name="kind"
          render={({ field }) => <Select options={withNone(paymentKinds)} value={field.value ?? NONE} onValueChange={(v) => field.onChange(v === NONE ? null : v)} />}
        />
      </Field>
      <Field label="Method">
        <Controller
          control={control}
          name="method"
          render={({ field }) => <Select options={withNone(paymentMethods)} value={field.value ?? NONE} onValueChange={(v) => field.onChange(v === NONE ? null : v)} />}
        />
      </Field>
      <Field label="Reference" helper="Invoice or transaction number">
        <TextInput autoComplete="off" {...register('reference')} />
      </Field>
      {invoiceNumber && (
        <Button size="sm" className="-mt-2 mb-2 self-start" onClick={() => setValue('reference', invoiceNumber, { shouldDirty: true })}>
          Invoice {invoiceNumber}
        </Button>
      )}
      <Field label="Notes">
        <Textarea {...register('notes')} />
      </Field>
    </FormModal>
  )
}

function PriceForm({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject(project)
  const form = useSchemaForm(priceSchema, {
    package_id: project.package_id ?? '',
    ad_count: project.ad_count == null ? '' : String(project.ad_count),
    ad_unit_price: project.ad_unit_price,
    total_price: project.total_price,
    discount: project.discount,
  })
  const { control, register, handleSubmit, formState } = form
  const pricingForm = form as unknown as UseFormReturn<PricingValues>
  const pricing = usePricing(pricingForm)
  const discount = useWatch({ control, name: 'discount' })
  const total = project.ads_uniform ? pricing.total : project.total_price

  return (
    <FormModal
      title="Edit price"
      onClose={onClose}
      dirty={formState.isDirty}
      saving={update.isPending}
      onSubmit={submitter(handleSubmit, ({ discount: off, ...rest }) =>
        // With one row per ad, the total and count belong to the rows.
        update.mutateAsync(project.ads_uniform ? { ad_count: rest.ad_count, ad_unit_price: rest.ad_unit_price, total_price: rest.total_price, discount: off } : { discount: off }),
      )}
    >
      {project.ads_uniform ? (
        <>
          <Field label="Number of ads" error={formState.errors.ad_count?.message}>
            <TextInput inputMode="numeric" autoComplete="off" {...register('ad_count')} />
          </Field>
          <PriceFields form={pricingForm} pricing={pricing} />
        </>
      ) : (
        <p className="m-0 text-body">
          <span className="block text-formlabel text-muted">Total of all ads</span>
          {formatRs(project.total_price) || '—'}
        </p>
      )}
      <FieldRow>
        <Field label="Discount" helper={discount != null && total != null && discount > total ? 'The discount is more than the price' : undefined}>
          <Controller control={control} name="discount" render={({ field }) => <AmountInput value={field.value} onValueChange={field.onChange} />} />
        </Field>
      </FieldRow>
      {pricing.dialogs}
    </FormModal>
  )
}

export function PaymentsSection({ project }: { project: Project }) {
  const payments = usePayments(project.id)
  const remove = useDeletePayment(project)
  const [editing, setEditing] = useState<Payment | 'new' | 'price' | null>(null)
  const [deleting, setDeleting] = useState<Payment | null>(null)
  const close = () => setEditing(null)

  return (
    <Card
      title="Payments"
      actions={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setEditing('new')}>
          Add
        </Button>
      }
      menu={[{ label: 'Edit price', icon: Pencil, onSelect: () => setEditing('price') }]}
    >
      {/* Every figure comes from the project_overview view. */}
      <p className="m-0 text-body">
        {formatRs(project.net_price) || 'No price'} total · {formatRs(project.paid_total)} paid
      </p>
      {payments.isPending ? (
        <SkeletonRows rows={1} />
      ) : payments.isError ? (
        <InlineError message="Couldn't load payments." onRetry={() => payments.refetch()} retrying={payments.isFetching} />
      ) : payments.data.length === 0 ? (
        <InlineEmpty text="No payments yet" />
      ) : (
        <ul className="m-0 list-none p-0" aria-label="Payment log">
          {payments.data.map((p) => (
            <li key={p.id} className="flex items-center gap-2 py-2 hair-t border-line">
              <div className="min-w-0 flex-1">
                <p className="m-0 text-row">{formatRs(p.amount)}</p>
                <p className="m-0 break-words text-secondary text-muted">
                  {[formatDate(p.paid_on), labelOf(paymentKinds, p.kind), labelOf(paymentMethods, p.method), p.reference].filter(Boolean).join(' · ')}
                </p>
              </div>
              <DropdownMenu
                trigger={<IconButton icon={MoreHorizontal} label={`Actions for payment of ${formatRs(p.amount)}`} />}
                items={[
                  { label: 'Edit', icon: Pencil, onSelect: () => setEditing(p) },
                  { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setDeleting(p) },
                ]}
              />
            </li>
          ))}
        </ul>
      )}
      {editing === 'price' && <PriceForm project={project} onClose={close} />}
      {editing && editing !== 'price' && <PaymentForm project={project} payment={editing === 'new' ? undefined : editing} onClose={close} />}
      {deleting && (
        <DeleteDialog
          title="Delete this payment?"
          consequence={`${formatRs(deleting.amount)} is removed from the paid total. This can't be undone.`}
          loading={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      )}
    </Card>
  )
}
