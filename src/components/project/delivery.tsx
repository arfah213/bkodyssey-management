// Client's product, and schedule & delivery.
import { Pencil, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Controller, useWatch, type Control, type FieldValues, type Path } from 'react-hook-form'
import { labelOf, productStatuses } from '../../lib/constants'
import { dueLabel, todayISO } from '../../lib/dates'
import { formatDate } from '../../lib/format'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { productSchema, scheduleSchema } from '../../lib/schemas'
import { useOnline } from '../../lib/useOnline'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { Card } from '../layout/card'
import { FieldRow } from '../layout/form-section'
import { Button, DatePicker, DetailList, Field, Progress, SegmentedControl, Stepper } from '../ui'

const DateField = <Values extends FieldValues>({ control, name, label }: { control: Control<Values, unknown, any>; name: Path<Values>; label: string }) => (
  <Field label={label}>
    <Controller control={control} name={name} render={({ field }) => <DatePicker value={field.value as string | null} onValueChange={field.onChange} />} />
  </Field>
)

/** Soft warnings: shown, never blocking. */
function Warnings({ locked, due, delivered }: { locked: string | null; due: string | null; delivered: string | null }) {
  const warnings = [
    delivered && locked && delivered < locked && 'Delivered before the deal was locked.',
    due && !delivered && due < todayISO() && 'Delivery is past due.',
  ].filter(Boolean) as string[]
  return warnings.map((text) => (
    <p key={text} role="status" className="m-0 flex items-center gap-2 text-secondary text-danger">
      <TriangleAlert size={16} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
      {text}
    </p>
  ))
}

function ProductForm({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject(project)
  const { control, handleSubmit, setValue, getValues, formState } = useSchemaForm(productSchema, {
    product_status: project.product_status,
    product_expected_on: project.product_expected_on,
    product_received_on: project.product_received_on,
    product_returned_on: project.product_returned_on,
  })
  const status = useWatch({ control, name: 'product_status' })
  return (
    <FormModal title="Client's product" onClose={onClose} dirty={formState.isDirty} saving={update.isPending} onSubmit={submitter(handleSubmit, (values) => update.mutateAsync(values))}>
      <Field label="Status">
        <Controller
          control={control}
          name="product_status"
          render={({ field }) => (
            <SegmentedControl
              options={[...productStatuses]}
              value={field.value}
              onValueChange={(next) => {
                field.onChange(next)
                const fill = next === 'received' ? 'product_received_on' : next === 'returned' ? 'product_returned_on' : null
                if (fill && !getValues(fill)) setValue(fill, todayISO(), { shouldDirty: true })
              }}
            />
          )}
        />
      </Field>
      {status === 'awaiting' && <DateField control={control} name="product_expected_on" label="Expected on" />}
      {(status === 'received' || status === 'returned') && <DateField control={control} name="product_received_on" label="Received on" />}
      {status === 'returned' && <DateField control={control} name="product_returned_on" label="Returned on" />}
    </FormModal>
  )
}

export function ProductSection({ project }: { project: Project }) {
  const [editing, setEditing] = useState(false)
  const status = project.product_status
  return (
    <Card
      title="Client's product"
      actions={
        <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit client's product" onClick={() => setEditing(true)}>
          Edit
        </Button>
      }
    >
      <DetailList
        items={[
          { label: 'Status', value: labelOf(productStatuses, status) },
          ...(status === 'awaiting' ? [{ label: 'Expected on', value: formatDate(project.product_expected_on) }] : []),
          ...(status === 'received' || status === 'returned' ? [{ label: 'Received on', value: formatDate(project.product_received_on) }] : []),
          ...(status === 'returned' ? [{ label: 'Returned on', value: formatDate(project.product_returned_on) }] : []),
        ]}
      />
      {editing && <ProductForm project={project} onClose={() => setEditing(false)} />}
    </Card>
  )
}

function ScheduleForm({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject(project)
  const { control, handleSubmit, formState } = useSchemaForm(scheduleSchema, {
    deal_locked_on: project.deal_locked_on,
    shoot_on: project.shoot_on,
    delivery_due_on: project.delivery_due_on,
    delivered_on: project.delivered_on,
  })
  const [locked, due, delivered] = useWatch({ control, name: ['deal_locked_on', 'delivery_due_on', 'delivered_on'] })
  return (
    <FormModal title="Schedule" onClose={onClose} dirty={formState.isDirty} saving={update.isPending} onSubmit={submitter(handleSubmit, (values) => update.mutateAsync(values))}>
      <FieldRow>
        <DateField control={control} name="deal_locked_on" label="Deal locked" />
        <DateField control={control} name="shoot_on" label="Shoot" />
        <DateField control={control} name="delivery_due_on" label="Delivery due" />
        <DateField control={control} name="delivered_on" label="Delivered" />
      </FieldRow>
      <Warnings locked={locked} due={due} delivered={delivered} />
    </FormModal>
  )
}

export function ScheduleSection({ project }: { project: Project }) {
  const update = useUpdateProject(project)
  const online = useOnline()
  const [editing, setEditing] = useState(false)
  const { ad_count, ads_delivered, delivery_due_on: due, delivered_on } = project
  return (
    <Card
      title="Schedule & delivery"
      actions={
        <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit schedule" onClick={() => setEditing(true)}>
          Edit
        </Button>
      }
    >
      <DetailList
        items={[
          { label: 'Deal locked', value: formatDate(project.deal_locked_on) },
          { label: 'Shoot', value: formatDate(project.shoot_on) },
          { label: 'Delivery due', value: due && (delivered_on || !project.is_active ? formatDate(due) : dueLabel(due)) },
          { label: 'Delivered', value: formatDate(delivered_on) },
        ]}
      />
      <Warnings locked={project.deal_locked_on} due={project.is_active ? due : null} delivered={delivered_on} />
      {project.ads_uniform ? (
        <Stepper
          label="Ads delivered"
          value={ads_delivered}
          max={ad_count ?? undefined}
          format={(v) => (ad_count == null ? `${v} delivered` : `${v} of ${ad_count} delivered`)}
          disabled={!online}
          onValueChange={(next) => update.mutate({ ads_delivered: next })}
        />
      ) : (
        <p className="m-0 text-body">
          {ads_delivered} of {ad_count ?? 0} delivered
        </p>
      )}
      {ad_count != null && ad_count > 0 && <Progress value={ads_delivered} max={ad_count} label="ads delivered" hideText />}
      {editing && <ScheduleForm project={project} onClose={() => setEditing(false)} />}
    </Card>
  )
}
