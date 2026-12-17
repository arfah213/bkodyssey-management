import { MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller } from 'react-hook-form'
import { formatDate } from '../../lib/format'
import { scriptFileProblem } from '../../lib/files'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { openBlankTab, useDeleteScript, useOpenScriptFile, useSaveScript, useScripts, type Script } from '../../lib/queries/scripts'
import { scriptSchema } from '../../lib/schemas'
import { DeleteDialog } from '../forms/delete-dialog'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { Card } from '../layout/card'
import { InlineEmpty } from '../layout/inline-empty'
import {
  Button, ClampText, ConfirmDialog, DatePicker, DropdownMenu, Field, FileChip, FileUpload, IconButton, InlineError, SkeletonRows, Textarea, useToast,
} from '../ui'

function ScriptForm({ project, script, onClose, onSent }: { project: Project; script?: Script; onClose: () => void; onSent: () => void }) {
  const save = useSaveScript(project.id)
  const toast = useToast()
  // undefined keeps the current file, null removes it.
  const [file, setFile] = useState<File | null | undefined>(undefined)
  const [progress, setProgress] = useState<number | undefined>(undefined)
  const { register, control, handleSubmit, formState } = useSchemaForm(scriptSchema, {
    body: script?.body ?? '',
    sent_on: script?.sent_on ?? null,
    notes: script?.notes ?? '',
  })
  const keptName = file === undefined ? script?.file_name : null
  let sentOn: string | null = null

  return (
    <FormModal
      title={script ? `Script v${script.version}` : 'Add script'}
      onClose={onClose}
      dirty={formState.isDirty || file !== undefined}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, async (values) => {
        sentOn = values.sent_on
        await save.mutateAsync({ script, values, file, onProgress: setProgress })
      })}
      onSaved={() => {
        toast({ kind: 'success', message: 'Script saved' })
        if (sentOn) onSent()
      }}
    >
      <Field label="Script text">
        <Textarea rows={6} {...register('body')} />
      </Field>
      <Field label="File">
        {keptName ? (
          <FileChip name={keptName} onRemove={() => setFile(null)} />
        ) : (
          <FileUpload
            file={file ?? null}
            progress={save.isPending && file ? progress : undefined}
            onReject={(message) => toast({ kind: 'error', message })}
            onFileChange={(next) => {
              const problem = next && scriptFileProblem(next)
              if (problem) toast({ kind: 'error', message: problem })
              else setFile(next ?? (script?.file_path ? null : undefined))
            }}
          />
        )}
      </Field>
      <Field label="Sent date" helper="Leave empty if not sent yet">
        <Controller control={control} name="sent_on" render={({ field }) => <DatePicker value={field.value} onValueChange={field.onChange} />} />
      </Field>
      <Field label="Notes">
        <Textarea {...register('notes')} />
      </Field>
    </FormModal>
  )
}

function ScriptFile({ script }: { script: Script }) {
  const open = useOpenScriptFile()
  return <FileChip name={script.file_name ?? 'File'} loading={open.isPending} onOpen={() => open.mutate({ path: script.file_path!, tab: openBlankTab() })} />
}

export function ScriptsSection({ project }: { project: Project }) {
  const scripts = useScripts(project.id)
  const remove = useDeleteScript(project.id)
  const update = useUpdateProject(project)
  const [editing, setEditing] = useState<Script | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Script | null>(null)
  const [askSent, setAskSent] = useState(false)

  return (
    <Card
      title="Scripts"
      count={scripts.data?.length || undefined}
      actions={
        <Button size="sm" variant="ghost" icon={Plus} onClick={() => setEditing('new')}>
          Add script
        </Button>
      }
    >
      {scripts.isPending ? (
        <SkeletonRows rows={1} />
      ) : scripts.isError ? (
        <InlineError message="Couldn't load scripts." onRetry={() => scripts.refetch()} retrying={scripts.isFetching} />
      ) : scripts.data.length === 0 ? (
        <InlineEmpty text="No scripts yet" />
      ) : (
        <ul className="m-0 list-none p-0">
          {scripts.data.map((script) => (
            <li key={script.id} className="flex flex-col gap-2 py-2 [&:not(:last-child)]:hair-b">
              <div className="flex items-center justify-between gap-2">
                <p className="m-0 text-row">
                  v{script.version}
                  <span className="pl-2 text-secondary text-muted">{script.sent_on ? `Sent ${formatDate(script.sent_on)}` : 'Not sent'}</span>
                </p>
                <DropdownMenu
                  trigger={<IconButton icon={MoreHorizontal} label={`Actions for script v${script.version}`} />}
                  items={[
                    { label: 'Edit', icon: Pencil, onSelect: () => setEditing(script) },
                    { label: 'Delete', icon: Trash2, destructive: true, onSelect: () => setDeleting(script) },
                  ]}
                />
              </div>
              {script.body && <ClampText text={script.body} />}
              {script.file_path && <ScriptFile script={script} />}
              {script.notes && <p className="m-0 text-secondary text-muted">{script.notes}</p>}
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <ScriptForm
          project={project}
          script={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSent={() => {
            // Only the first sent script of an inquiry suggests moving on.
            const sentBefore = scripts.data?.some((s) => s.sent_on)
            if (!sentBefore && project.stage === 'inquiry') setAskSent(true)
          }}
        />
      )}
      {deleting && (
        <DeleteDialog
          title={`Delete script v${deleting.version}?`}
          consequence={deleting.file_path ? "Its file is deleted too. This can't be undone." : "This can't be undone."}
          loading={remove.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting, { onSuccess: () => setDeleting(null) })}
        />
      )}
      <ConfirmDialog
        open={askSent}
        onOpenChange={setAskSent}
        title="Move this project to Script sent?"
        description="This is the first script with a sent date."
        confirmLabel="Yes"
        cancelLabel="Keep as inquiry"
        onConfirm={() => {
          update.mutate({ stage: 'script_sent' })
          setAskSent(false)
        }}
      />
    </Card>
  )
}
