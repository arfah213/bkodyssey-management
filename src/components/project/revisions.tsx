import { MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { todayISO } from '../../lib/dates'
import { formatDate } from '../../lib/format'
import type { Project } from '../../lib/queries/projects'
import { useDeleteRevision, useMarkRevision, useRevisions, useSaveRevision, type Revision } from '../../lib/queries/revisions'
import { revisionSchema } from '../../lib/schemas'
import { useOnline } from '../../lib/useOnline'
import { DeleteDialog } from '../forms/delete-dialog'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { Card } from '../layout/card'
import { InlineEmpty } from '../layout/inline-empty'
import { Button, DatePicker, DropdownMenu, Field, IconButton, InlineError, SkeletonRows, Textarea, useToast } from '../ui'

function RevisionForm({ project, revision, onClose }: { project: Project; revision?: Revision; onClose: () => void }) {
  const save = useSaveRevision(project)
  const { register, control, handleSubmit, formState } = useSchemaForm(revisionSchema, {
    requested_on: revision ? revision.requested_on : todayISO(),
    details: revision?.details ?? '',
    done_on: revision?.done_on ?? null,
  })
  return (
    <FormModal
      title={revision ? 'Edit revision' : 'Add revision'}
      onClose={onClose}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, (values) => save.mutateAsync({ id: revision?.id, values }))}
    >
      <Field label="Requested on">
        <Controller control={control} name="requested_on" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} />} />
      </Field>
      <Field label="Details">
        <Textarea rows={5} {...register('details')} />
      </Field>
      {revision?.done_on && (
        <Field label="Done on">
          <Controller control={control} name="done_on" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} />} />
        </Field>
      )}
    </FormModal>
  )
}

export function RevisionsSection({ project }: { project: Project }) {
  const revisions = useRevisions(project.id)
  const mark = useMarkRevision(project)
  const remove = useDeleteRevision(project)
  const toast = useToast()
  const online = useOnline()
  const [editing, setEditing] = useState<Revision | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Revision | null>(null)

  const markDone = (revision: Revision) =>
    mark.mutate(
      { id: revision.id, done_on: todayISO() },
      { onSuccess: () => toast({ kind: 'undo', message: 'Revision done', onUndo: () => mark.mutate({ id: revision.id, done_on: null }) }) },
    )

  const list = (items: Revision[], label: string) =>
    items.length > 0 && (
      <div>
        <p className="m-0 text-label text-muted">{label}</p>
        <ul className="m-0 list-none p-0" aria-label={`${label} revisions`}>
          {items.map((r) => (
            <li key={r.id} className="flex items-start gap-2 py-2 [&:not(:last-child)]:hair-b">
              <div className="min-w-0 flex-1">
                <p className="m-0 whitespace-pre-wrap break-words text-body">{r.details || 'No details'}</p>
                <p className="m-0 text-secondary text-muted">
                  {[r.requested_on && `Requested ${formatDate(r.requested_on)}`, r.done_on && `done ${formatDate(r.done_on)}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              {!r.done_on && (
                <Button size="sm" disabled={!online} onClick={() => markDone(r)}>
                  Mark done
                </Button>
              )}
              <DropdownMenu
                trigger={<IconButton icon={MoreHorizontal} label={`Actions for revision ${r.details?.slice(0, 30) ?? ''}`} />}
                items={[
                  { label: 'Edit', icon: Pencil, onSelect: () => setEditing(r) },
                  ...(r.done_on ? [{ label: 'Reopen', icon: RotateCcw, disabled: !online, onSelect: () => mark.mutate({ id: r.id, done_on: null }) }] : []),
                  { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setDeleting(r) },
                ]}
              />
            </li>
          ))}
        </ul>
      </div>
    )

  return (
    <Card
      title="Revisions"
      actions={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setEditing('new')}>
          Add revision
        </Button>
      }
    >
      {revisions.isPending ? (
        <SkeletonRows rows={1} />
      ) : revisions.isError ? (
        <InlineError message="Couldn't load revisions." onRetry={() => revisions.refetch()} retrying={revisions.isFetching} />
      ) : revisions.data.length === 0 ? (
        <InlineEmpty text="No revisions" />
      ) : (
        <>
          {list(revisions.data.filter((r) => !r.done_on), 'Open')}
          {list(revisions.data.filter((r) => r.done_on), 'Done')}
        </>
      )}
      {editing && <RevisionForm project={project} revision={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteDialog
          title="Delete this revision?"
          consequence="This can't be undone."
          loading={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        />
      )}
    </Card>
  )
}
