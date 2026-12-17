// Picking a stage, with its rules: used by the project header and the follow-up drawer.
import { useState, type ReactElement } from 'react'
import { Controller } from 'react-hook-form'
import { stages } from '../../lib/constants'
import { todayISO } from '../../lib/dates'
import { stageChange, type ProjectStage } from '../../lib/project-rules'
import { useUpdateProject, type Project } from '../../lib/queries/projects'
import { refusalSchema } from '../../lib/schemas'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { ConfirmDialog, DropdownMenu, Field, stages as stageLabels, Textarea, useToast } from '../ui'

function RefusalForm({ project, onClose, onSaved }: { project: Project; onClose: () => void; onSaved?: () => void }) {
  const update = useUpdateProject(project)
  const { control, handleSubmit, formState } = useSchemaForm(refusalSchema, { refusal_reason: project.refusal_reason ?? '' })
  return (
    <FormModal
      title="Mark as refused"
      saveLabel="Mark refused"
      onClose={onClose}
      onSaved={onSaved}
      dirty={formState.isDirty}
      saving={update.isPending}
      onSubmit={submitter(handleSubmit, (values) => update.mutateAsync({ ...values, stage: 'refused' }))}
    >
      <Field label="Reason" helper="Optional">
        <Controller control={control} name="refusal_reason" render={({ field }) => <Textarea value={field.value ?? ''} onChange={field.onChange} />} />
      </Field>
    </FormModal>
  )
}

/** `onDone` runs once the change and any follow-up question are finished. */
export function StageMenu({ project, trigger, onDone }: { project: Project; trigger: ReactElement; onDone?: () => void }) {
  const toast = useToast()
  const update = useUpdateProject(project)
  const [modal, setModal] = useState<'refuse' | 'delivered' | null>(null)
  const close = () => setModal(null)

  const pick = (stage: ProjectStage) => {
    if (stage === project.stage) return
    const change = stageChange(project, stage, todayISO())
    // Refused is saved from its dialog, so cancelling keeps the current stage.
    if (change.askReason) return setModal('refuse')
    // mutateAsync: the toast must still appear if the host closes at once.
    update.mutateAsync(change.patch).then(
      () => {
        if (change.filledDealLocked) toast({ kind: 'undo', message: 'Accepted. Deal locked today.', onUndo: () => update.mutate(change.undo) })
      },
      () => {}, // already shown as a toast
    )
    if (change.askAllDelivered) setModal('delivered')
    else onDone?.()
  }

  return (
    <>
      <DropdownMenu
        trigger={trigger}
        items={stages.map((stage) => ({ label: stageLabels[stage].label, checked: stage === project.stage, onSelect: () => pick(stage) }))}
      />
      {modal === 'refuse' && <RefusalForm project={project} onClose={close} onSaved={onDone} />}
      <ConfirmDialog
        open={modal === 'delivered'}
        onOpenChange={(open) => {
          if (open) return
          close()
          onDone?.()
        }}
        title={`Mark all ${project.ad_count} ads as delivered?`}
        description={`${project.ads_delivered} of ${project.ad_count} are marked so far.`}
        confirmLabel="Mark all"
        cancelLabel="Keep as is"
        onConfirm={() => {
          update.mutate({ ads_delivered: project.ad_count! })
          close()
          onDone?.()
        }}
      />
    </>
  )
}
