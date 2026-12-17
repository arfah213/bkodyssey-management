import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { formatRs, plural } from '../../lib/format'
import { useDeletePackage, usePackages, usePackageUsage, useSavePackage, type Package } from '../../lib/queries/packages'
import { packageSchema } from '../../lib/schemas'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { Card } from '../layout/card'
import { FieldRow } from '../layout/form-section'
import { InlineEmpty } from '../layout/inline-empty'
import { AmountInput, Button, ConfirmDialog, DataTable, DropdownMenu, Field, IconButton, InlineError, ListRow, SkeletonRows, Switch, Textarea, TextInput } from '../ui'
import { DeleteDialog } from './delete-dialog'
import { FormModal, submitter, useSchemaForm } from './form-modal'

function PackageForm({ pkg, onClose }: { pkg?: Package; onClose: () => void }) {
  const save = useSavePackage()
  const { register, control, handleSubmit, formState } = useSchemaForm(packageSchema, {
    name: pkg?.name ?? '',
    description: pkg?.description ?? '',
    ad_count: pkg?.ad_count == null ? '' : String(pkg.ad_count),
    price: pkg?.price ?? null,
    is_active: pkg?.is_active ?? true,
  })
  const { errors, isDirty } = formState
  return (
    <FormModal
      title={pkg ? 'Edit package' : 'New package'}
      onClose={onClose}
      dirty={isDirty}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, (values) => save.mutateAsync({ id: pkg?.id, values }))}
    >
      <Field label="Name" error={errors.name?.message} helper="Like Starter, 2 reels">
        <TextInput autoComplete="off" aria-required="true" {...register('name')} />
      </Field>
      <Field label="Description">
        <Textarea {...register('description')} />
      </Field>
      <FieldRow>
        <Field label="Number of ads" error={errors.ad_count?.message}>
          <TextInput inputMode="numeric" autoComplete="off" {...register('ad_count')} />
        </Field>
        <Field label="Price" error={errors.price?.message}>
          <Controller control={control} name="price" render={({ field }) => <AmountInput value={field.value} onValueChange={field.onChange} />} />
        </Field>
      </FieldRow>
      <Controller control={control} name="is_active" render={({ field }) => <Switch label="Active" checked={field.value} onCheckedChange={field.onChange} />} />
    </FormModal>
  )
}

/** Deletes an unused package; a used one can only be deactivated. */
function RemovePackage({ pkg, onClose }: { pkg: Package; onClose: () => void }) {
  const usage = usePackageUsage(pkg.id)
  const remove = useDeletePackage()
  const save = useSavePackage()

  if (usage.data) {
    return (
      <ConfirmDialog
        open
        onOpenChange={(open) => !open && onClose()}
        title={`${pkg.name} is in use`}
        description={`${plural(usage.data, 'project')} use it, so it can't be deleted. ${pkg.is_active ? 'Deactivate it to hide it from new projects.' : 'It is already inactive.'}`}
        confirmLabel="Deactivate"
        disabled={!pkg.is_active}
        loading={save.isPending}
        onConfirm={() => save.mutate({ id: pkg.id, values: { name: pkg.name, is_active: false } }, { onSuccess: onClose })}
      />
    )
  }
  return (
    <DeleteDialog
      title={`Delete ${pkg.name}?`}
      consequence={usage.data === 0 ? "No project uses it. This can't be undone." : undefined}
      countFailed={usage.isError}
      loading={remove.isPending}
      onClose={onClose}
      onConfirm={() => remove.mutate(pkg.id, { onSuccess: onClose })}
    />
  )
}

export function PackagesSection() {
  const packages = usePackages()
  const [editing, setEditing] = useState<Package | 'new' | null>(null)
  const [removing, setRemoving] = useState<Package | null>(null)
  const laptop = useIsLaptop()
  const menu = (pkg: Package) => (
    <DropdownMenu
      trigger={<IconButton icon={MoreHorizontal} label={`Actions for ${pkg.name}`} />}
      items={[
        { label: 'Edit', icon: Pencil, onSelect: () => setEditing(pkg) },
        { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setRemoving(pkg) },
      ]}
    />
  )
  return (
    <Card
      title="Packages"
      actions={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setEditing('new')}>
          Add package
        </Button>
      }
    >
      {packages.isPending ? (
        <SkeletonRows rows={2} />
      ) : packages.isError ? (
        <InlineError message="Couldn't load packages." onRetry={() => packages.refetch()} retrying={packages.isFetching} />
      ) : packages.data.length === 0 ? (
        <InlineEmpty text="No packages yet" />
      ) : laptop ? (
        <DataTable<Package>
          label="Packages"
          rows={packages.data}
          rowKey={(p) => p.id}
          onRowClick={setEditing}
          actions={menu}
          columns={[
            { key: 'name', header: 'Name', wide: true, cell: (p) => p.name },
            { key: 'ads', header: 'Ads', cell: (p) => p.ad_count ?? '–', align: 'right' },
            { key: 'price', header: 'Price', cell: (p) => formatRs(p.price) || '–', align: 'right' },
            { key: 'status', header: 'Status', cell: (p) => (p.is_active ? 'Active' : <span className="text-muted">Inactive</span>) },
          ]}
        />
      ) : (
        <div>
          {packages.data.map((pkg) => (
            <ListRow
              key={pkg.id}
              title={pkg.name}
              status={pkg.is_active ? undefined : 'neutral'}
              statusLabel={pkg.is_active ? undefined : 'Inactive'}
              secondary={[pkg.ad_count != null && plural(pkg.ad_count, 'ad'), formatRs(pkg.price)].filter(Boolean).join(' · ') || undefined}
              onClick={() => setEditing(pkg)}
              trailing={menu(pkg)}
            />
          ))}
        </div>
      )}
      {editing && <PackageForm pkg={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && <RemovePackage pkg={removing} onClose={() => setRemoving(null)} />}
    </Card>
  )
}
