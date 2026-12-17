import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { countdown, todayISO } from '../../lib/dates'
import { formatDate, formatRs, plural } from '../../lib/format'
import { useClient } from '../../lib/queries/clients'
import { useDeleteProject, useProjectDeleteSummary, useUpdateProject, type Project } from '../../lib/queries/projects'
import { titleSchema } from '../../lib/schemas'
import { useIsLaptop } from '../../lib/useMediaQuery'
import { useOnline } from '../../lib/useOnline'
import { ContactButtons } from '../forms/contact-links'
import { DeleteDialog } from '../forms/delete-dialog'
import { FormModal, submitter, useSchemaForm } from '../forms/form-modal'
import { KeyFigures } from '../layout/key-figures'
import { Page } from '../layout/page'
import { StageTrack } from '../layout/stage-track'
import { StageMenu } from './stage-menu'
import { DropdownMenu, Field, IconButton, PaymentStatusPill, StagePill, TextInput, useToast, type PaymentStatus } from '../ui'
import { leaveOverlays } from '../../lib/overlays'

function TitleForm({ project, onClose }: { project: Project; onClose: () => void }) {
  const update = useUpdateProject(project)
  const { register, handleSubmit, formState } = useSchemaForm(titleSchema, { title: project.title ?? '' })
  return (
    <FormModal title="Edit title" onClose={onClose} dirty={formState.isDirty} saving={update.isPending} onSubmit={submitter(handleSubmit, (values) => update.mutateAsync(values))}>
      <Field label="Title" helper="Like Eid campaign">
        <TextInput autoComplete="off" {...register('title')} />
      </Field>
    </FormModal>
  )
}

export function ProjectHeader({ project, title }: { project: Project; title: string }) {
  const navigate = useNavigate()
  const laptop = useIsLaptop()
  const toast = useToast()
  const online = useOnline()
  const client = useClient(project.client_id)
  const remove = useDeleteProject()
  const [modal, setModal] = useState<'title' | 'delete' | null>(null)
  const close = () => setModal(null)
  const summary = useProjectDeleteSummary(project.id, modal === 'delete')
  const counts = summary.data

  const contact = client.data && <ContactButtons client={{ name: client.data.name, phone: client.data.phone, whatsapp: client.data.whatsapp }} />
  const due = project.delivery_due_on
  const stageMenu = <StageMenu project={project} trigger={<StagePill stage={project.stage} onClick={() => {}} disabled={!online} />} />

  return (
    <div className="flex flex-col gap-6">
      <Page
        title={title}
        breadcrumb={[
          { label: 'Clients', to: '/clients' },
          { label: project.client_name ?? 'Client', to: `/clients/${project.client_id}` },
        ]}
        actions={
          <>
            {laptop && contact}
            <DropdownMenu
              trigger={<IconButton icon={MoreHorizontal} label="Project actions" />}
              items={[
                { label: 'Edit title', icon: Pencil, onSelect: () => setModal('title') },
                { label: 'Delete project', icon: Trash2, destructive: true, onSelect: () => setModal('delete') },
              ]}
            />
          </>
        }
      />
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {stageMenu}
          {!laptop && (
            <Link to={`/clients/${project.client_id}`} className="flex min-h-11 items-center rounded-control text-row text-info no-underline">
              {project.client_name}
            </Link>
          )}
        </div>
        {!laptop && contact && <div className="flex flex-wrap gap-2">{contact}</div>}
        {project.stage === 'refused' && project.refusal_reason && <p className="m-0 text-secondary text-muted">Reason: {project.refusal_reason}</p>}
        <StageTrack stage={project.stage} />
      </div>
      <KeyFigures
        items={[
          {
            label: 'Total',
            value: formatRs(project.net_price) || '—',
            note: project.discount ? `after ${formatRs(project.discount)} discount` : undefined,
          },
          { label: 'Paid', value: formatRs(project.paid_total) },
          {
            label: 'Balance',
            value: formatRs(project.balance) || '—',
            note: <PaymentStatusPill status={(project.payment_status ?? 'no_price') as PaymentStatus} />,
          },
          {
            label: 'Delivery due',
            value: due ? formatDate(due) : '—',
            note: project.delivered_on ? `Delivered ${formatDate(project.delivered_on)}` : due && project.is_active ? <span className={due < todayISO() ? 'text-danger' : undefined}>{countdown(due)}</span> : undefined,
          },
        ]}
      />

      {modal === 'title' && <TitleForm project={project} onClose={close} />}
      {modal === 'delete' && (
        <DeleteDialog
          title="Delete this project?"
          consequence={
            counts &&
            `This also deletes ${plural(counts.scripts, 'script')}, ${plural(counts.payments, 'payment')}, ${plural(counts.revisions, 'revision')} and ${plural(counts.files.length, 'file')}. It can't be undone.`
          }
          countFailed={summary.isError}
          loading={remove.isPending}
          onClose={close}
          onConfirm={() => {
            // mutateAsync, not mutate callbacks: this header unmounts as soon as the project is gone.
            remove.mutateAsync(project).then(
              () => {
                toast({ kind: 'success', message: 'Project deleted' })
                leaveOverlays(() => navigate(`/clients/${project.client_id}`, { replace: true }))
              },
              () => {}, // already shown as a toast
            )
          }}
        />
      )}
    </div>
  )
}
