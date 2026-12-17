// What "Mark done" does for each kind of reminder (PLAN.md section 5). Always asks first.
import { addDays } from 'date-fns'
import { useState } from 'react'
import { toISODate } from '../../lib/format'
import type { Project } from '../../lib/queries/projects'
import { useCloseRevision, useMarkDelivered, useOpenRevision, usePatchProject } from '../../lib/queries/reminders'
import type { ReminderItem } from '../../lib/reminders'
import { OFFLINE_REASON, useOnline } from '../../lib/useOnline'
import { FormOverlay } from '../layout/form-overlay'
import { PaymentForm } from '../project/payments'
import { StageMenu } from '../project/stage-menu'
import { Button, Checkbox, ConfirmDialog } from '../ui'

export type Marking = { item: ReminderItem; project: Project }

type Props = Marking & {
  today: string
  onClose: () => void
  /** Shows the toast with Undo; runs from the page, which outlives this overlay. */
  done: (message: string, undo?: () => Promise<unknown>) => void
}

// The pipeline stages a delivery can move on from.
const beforeDelivered = ['inquiry', 'script_sent', 'negotiating', 'accepted', 'in_production']
const offline = (online: boolean) => (online ? '' : ` ${OFFLINE_REASON}: this is off until you reconnect.`)

function Delivery({ item, project, onClose, done }: Props) {
  const online = useOnline()
  const mark = useMarkDelivered()
  // Each option shows only when it would change something.
  const canTick = project.ad_count != null && project.ads_delivered < project.ad_count
  const canMove = beforeDelivered.includes(project.stage)
  const [allAds, setAllAds] = useState(true)
  const [setStage, setSetStage] = useState(true)

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !mark.isPending && onClose()}
      title="Mark as delivered?"
      description={`${item.client_name}, ${item.project_title}: delivered today.${offline(online)}`}
      confirmLabel="Mark delivered"
      loading={mark.isPending}
      disabled={!online}
      onConfirm={() => {
        mark.mutateAsync({ project, allAds: canTick && allAds, setStage: canMove && setStage }).then(
          (undo) => {
            done('Marked delivered', undo)
            onClose()
          },
          () => {}, // already shown as a toast
        )
      }}
    >
      {(canTick || canMove) && (
        <div>
          {canTick && <Checkbox label="Mark all ads delivered" checked={allAds} onCheckedChange={setAllAds} />}
          {canMove && <Checkbox label="Move stage to Delivered" checked={setStage} onCheckedChange={setSetStage} />}
        </div>
      )}
    </ConfirmDialog>
  )
}

function Product({ item, project, today, onClose, done }: Props) {
  const online = useOnline()
  const patch = usePatchProject()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !patch.isPending && onClose()}
      title="Product received?"
      description={`${item.client_name}, ${item.project_title}: received today.${offline(online)}`}
      confirmLabel="Mark received"
      loading={patch.isPending}
      disabled={!online}
      onConfirm={() => {
        const before = { product_status: project.product_status, product_received_on: project.product_received_on }
        patch.mutateAsync({ id: project.id, patch: { product_status: 'received', product_received_on: today } }).then(
          () => {
            done('Product received', () => patch.mutateAsync({ id: project.id, patch: before }))
            onClose()
          },
          () => {},
        )
      }}
    />
  )
}

function FollowUp({ item, project, today, onClose, done }: Props) {
  const online = useOnline()
  const patch = usePatchProject()
  const snooze = (days: number) => {
    const follow_up_on = toISODate(addDays(new Date(`${today}T00:00:00`), days))
    patch.mutateAsync({ id: project.id, patch: { follow_up_on } }).then(
      () => {
        done(`Follow up moved ${days} ${days === 1 ? 'day' : 'days'}`, () => patch.mutateAsync({ id: project.id, patch: { follow_up_on: project.follow_up_on } }))
        onClose()
      },
      () => {},
    )
  }
  return (
    <FormOverlay
      open
      onOpenChange={(open) => !open && onClose()}
      title="Follow up"
      footer={
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      }
    >
      <div className="flex flex-col gap-8 pb-1">
        <p className="m-0 text-body">
          {item.client_name}, {item.project_title}
        </p>
        <div role="group" aria-label="Follow up again in" className="flex flex-col gap-2">
          <p className="m-0 text-formlabel text-muted">Follow up again in</p>
          <div className="flex gap-2">
            {[1, 3, 7].map((days) => (
              <Button key={days} block disabled={!online || patch.isPending} onClick={() => snooze(days)}>
                {days} {days === 1 ? 'day' : 'days'}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <p className="m-0 text-formlabel text-muted">Or, if they have answered</p>
          <StageMenu project={project} onDone={onClose} trigger={<Button disabled={!online}>Update stage</Button>} />
        </div>
        {!online && <p className="m-0 text-secondary text-info">{OFFLINE_REASON}.</p>}
      </div>
    </FormOverlay>
  )
}

function Revision({ item, project, today, onClose, done }: Props) {
  const online = useOnline()
  const revision = useOpenRevision(project.id)
  const close = useCloseRevision()
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && !close.isPending && onClose()}
      title="Close this revision?"
      description={`${item.client_name}, ${item.project_title}: ${revision.data?.details?.trim() || 'the open revision'}.${offline(online)}`}
      confirmLabel="Mark done"
      loading={close.isPending}
      disabled={!online || !revision.data}
      error={revision.isError ? "Couldn't load the revision." : undefined}
      onConfirm={() => {
        const id = revision.data!.id
        close.mutateAsync({ id, done_on: today }).then(
          () => {
            done('Revision done', () => close.mutateAsync({ id, done_on: null }))
            onClose()
          },
          () => {},
        )
      }}
    />
  )
}

export function MarkDone(props: Props) {
  switch (props.item.type) {
    case 'delivery':
      return <Delivery {...props} />
    case 'payment':
      return <PaymentForm project={props.project} prefill={{ amount: props.item.amount!, kind: 'final' }} onClose={props.onClose} />
    case 'product':
      return <Product {...props} />
    case 'follow-up':
      return <FollowUp {...props} />
    case 'revision':
      return <Revision {...props} />
    default:
      return null // a shoot drops off on its own
  }
}
