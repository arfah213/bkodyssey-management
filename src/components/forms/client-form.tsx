import { TriangleAlert } from 'lucide-react'
import { Controller, useWatch } from 'react-hook-form'
import { Link } from 'react-router'
import { useClientsWithPhone, useSaveClient, type Client } from '../../lib/queries/clients'
import { clientSchema } from '../../lib/schemas'
import { normalizePhone } from '../../lib/format'
import { phoneSearchKey } from '../../lib/search'
import { Field, PhoneInput, Switch, Textarea, TextInput, useToast } from '../ui'
import { FormModal, submitter, useSchemaForm } from './form-modal'

type Props = { client?: Client; onClose: () => void; onSaved?: (id: string) => void }

export function ClientForm({ client, onClose, onSaved }: Props) {
  const save = useSaveClient()
  const toast = useToast()
  let savedId = ''
  const { register, control, handleSubmit, formState } = useSchemaForm(clientSchema, {
    name: client?.name ?? '',
    business_name: client?.business_name ?? '',
    phone: client?.phone ?? '',
    whatsapp_same: !client?.whatsapp || normalizePhone(client.whatsapp) === normalizePhone(client.phone),
    whatsapp: client?.whatsapp ?? '',
    email: client?.email ?? '',
    instagram: client?.instagram ?? '',
    city: client?.city ?? '',
    notes: client?.notes ?? '',
  })
  const { errors, isDirty } = formState
  const same = useWatch({ control, name: 'whatsapp_same' })
  const phone = useWatch({ control, name: 'phone' })
  const duplicates = useClientsWithPhone(phoneSearchKey(phone)).data?.filter((c) => c.id !== client?.id) ?? []

  return (
    <FormModal
      size="lg"
      title={client ? 'Edit client' : 'New client'}
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, async (values) => {
        savedId = (await save.mutateAsync({ id: client?.id ?? undefined, values })).id
      })}
      onSaved={() => {
        toast({ kind: 'success', message: client ? 'Client saved' : 'Client added' })
        onSaved?.(savedId)
      }}
    >
      <Field label="Name" error={errors.name?.message}>
        <TextInput autoComplete="off" aria-required="true" {...register('name')} />
      </Field>
      <Field label="Business name">
        <TextInput autoComplete="off" {...register('business_name')} />
      </Field>
      <Field label="Phone">
        <Controller control={control} name="phone" render={({ field }) => <PhoneInput value={field.value ?? ''} onValueChange={field.onChange} />} />
      </Field>
      {duplicates.length > 0 && (
        <p role="status" className="m-0 -mt-3 mb-1 flex items-start gap-2 text-secondary text-info">
          <TriangleAlert size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            This number is already saved for{' '}
            <Link to={`/clients/${duplicates[0].id}`} className="rounded-control font-medium text-info underline">
              {duplicates[0].name}
            </Link>
            . You can still save.
          </span>
        </p>
      )}
      <Controller control={control} name="whatsapp_same" render={({ field }) => <Switch label="WhatsApp same as phone" checked={field.value} onCheckedChange={field.onChange} />} />
      {!same && (
        <Field label="WhatsApp">
          <Controller control={control} name="whatsapp" render={({ field }) => <PhoneInput value={field.value ?? ''} onValueChange={field.onChange} />} />
        </Field>
      )}
      <Field label="Email" error={errors.email?.message}>
        <TextInput type="email" autoComplete="off" autoCapitalize="none" {...register('email')} />
      </Field>
      <Field label="Instagram" helper="Handle or link">
        <TextInput autoComplete="off" autoCapitalize="none" {...register('instagram')} />
      </Field>
      <Field label="City">
        <TextInput autoComplete="off" {...register('city')} />
      </Field>
      <Field label="Notes">
        <Textarea {...register('notes')} />
      </Field>
    </FormModal>
  )
}
