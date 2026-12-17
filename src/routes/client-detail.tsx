import { Mail, MoreHorizontal, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ClientForm } from '../components/forms/client-form'
import { ContactButtons } from '../components/forms/contact-links'
import { DeleteDialog } from '../components/forms/delete-dialog'
import { FormModal, submitter, useSchemaForm } from '../components/forms/form-modal'
import { Card } from '../components/layout/card'
import { Grid, Main, Side } from '../components/layout/grid'
import { InlineEmpty } from '../components/layout/inline-empty'
import { isBadId, Missing } from '../components/layout/missing'
import { Page } from '../components/layout/page'
import {
  Avatar, Button, DataTable, DropdownMenu, Field, IconButton, InlineError, LinkButton, ListRow, SkeletonCard, SkeletonRows, StagePill, stages, Textarea, useToast,
} from '../components/ui'
import { dueLabel } from '../lib/dates'
import { formatDate, formatRs, plural } from '../lib/format'
import { projectTitle, sortProjects } from '../lib/project-rules'
import { useClient, useClientDeleteSummary, useDeleteClient, useSaveClient, type Client } from '../lib/queries/clients'
import { useClientProjects } from '../lib/queries/projects'
import { clientNotesSchema } from '../lib/schemas'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'
import { leaveOverlays } from '../lib/overlays'

const instagramLink = (value: string) =>
  /^https?:\/\//i.test(value) ? value : `https://instagram.com/${encodeURIComponent(value.replace(/^@/, ''))}`

function NotesForm({ client, onClose }: { client: Client; onClose: () => void }) {
  const save = useSaveClient()
  const { register, handleSubmit, formState } = useSchemaForm(clientNotesSchema, { notes: client.notes ?? '' })
  return (
    <FormModal
      title="Notes"
      onClose={onClose}
      dirty={formState.isDirty}
      saving={save.isPending}
      onSubmit={submitter(handleSubmit, (values) => save.mutateAsync({ id: client.id!, values: { ...values, name: client.name! } }))}
    >
      <Field label="Notes">
        <Textarea rows={6} {...register('notes')} />
      </Field>
    </FormModal>
  )
}

export default function ClientDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const client = useClient(id)
  const projects = useClientProjects(id)
  const remove = useDeleteClient()
  const [modal, setModal] = useState<'edit' | 'notes' | 'delete' | null>(null)
  const close = () => setModal(null)
  const summary = useClientDeleteSummary(id, modal === 'delete')
  const laptop = useIsLaptop()
  useDocumentTitle(client.data?.name ?? 'Client')

  if (client.isPending) {
    return (
      <Page title="Client" backTo="/clients">
        <Grid>
          <Main className="order-2 lg:order-1">
            <SkeletonRows />
          </Main>
          <Side className="order-1 lg:order-2">
            <SkeletonCard />
          </Side>
        </Grid>
      </Page>
    )
  }
  if (!client.data) {
    return (
      <Page title="Client" backTo="/clients">
        {client.isError && !isBadId(client.error) ? (
          <InlineError message="Couldn't load this client." onRetry={() => client.refetch()} retrying={client.isFetching} />
        ) : (
          <Missing title="Client not found" text="This client doesn't exist. It may have been deleted." to="/clients" label="Back to clients" />
        )}
      </Page>
    )
  }
  const c = client.data
  const counts = summary.data

  const newProject = () => navigate(`/projects/new?client=${id}`)
  const due = (p: { delivery_due_on: string | null; is_active: boolean | null; delivered_on: string | null }) =>
    p.delivery_due_on ? (p.is_active && !p.delivered_on ? dueLabel(p.delivery_due_on) : formatDate(p.delivery_due_on)) : null
  const rows = sortProjects(projects.data ?? [])

  const contact = (
    <Card title="Contact">
      <div className="flex items-center gap-3">
        <Avatar name={c.name!} size="lg" />
        <div className="min-w-0">
          <p className="m-0 truncate text-row">{c.business_name || c.name}</p>
          <p className="m-0 truncate text-secondary text-muted">{[c.city, c.phone].filter(Boolean).join(' · ')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ContactButtons client={{ name: c.name, phone: c.phone, whatsapp: c.whatsapp }} />
        {c.email && (
          <LinkButton icon={Mail} href={`mailto:${c.email}`}>
            Email
          </LinkButton>
        )}
      </div>
      {c.instagram && (
        <p className="m-0 text-body">
          <span className="text-muted">Instagram </span>
          <a href={instagramLink(c.instagram)} target="_blank" rel="noopener noreferrer" className="break-all rounded-control text-info">
            {c.instagram}
          </a>
        </p>
      )}
    </Card>
  )
  const notes = (
    <Card
      title="Notes"
      actions={
        <Button size="sm" variant="ghost" icon={Pencil} aria-label="Edit notes" onClick={() => setModal('notes')}>
          Edit
        </Button>
      }
    >
      <p className={`m-0 whitespace-pre-wrap break-words text-body ${c.notes ? '' : 'text-muted'}`}>{c.notes || 'No notes.'}</p>
    </Card>
  )
  const list = (
    <Card
      title="Projects"
      count={projects.data?.length || undefined}
      actions={
        <Button size="sm" variant="ghost" icon={Plus} onClick={newProject}>
          New project
        </Button>
      }
    >
      {projects.isPending ? (
        <SkeletonRows rows={2} />
      ) : projects.isError ? (
        <InlineError message="Couldn't load projects." onRetry={() => projects.refetch()} retrying={projects.isFetching} />
      ) : rows.length === 0 ? (
        <InlineEmpty text="No projects yet" />
      ) : laptop ? (
        <DataTable
          label="Projects"
          rows={rows}
          rowKey={(p) => p.id}
          rowHref={(p) => `/projects/${p.id}`}
          columns={[
            { key: 'title', header: 'Title', wide: true, cell: (p) => projectTitle(p, projects.data) },
            { key: 'stage', header: 'Stage', cell: (p) => <StagePill stage={p.stage} /> },
            { key: 'due', header: 'Due', cell: (p) => due(p) ?? '–' },
            { key: 'delivered', header: 'Delivered', cell: (p) => (p.ad_count ? `${p.ads_delivered}/${p.ad_count}` : '–') },
            { key: 'balance', header: 'Balance', align: 'right', cell: (p) => formatRs(p.balance) || '–' },
          ]}
        />
      ) : (
        <div>
          {rows.map((p) => (
            <ListRow
              key={p.id}
              to={`/projects/${p.id}`}
              title={projectTitle(p, projects.data)}
              status={stages[p.stage].tone}
              statusLabel={stages[p.stage].label}
              secondary={due(p) ? `Due ${due(p)}` : undefined}
              badge={p.ad_count ? <span className="text-secondary text-muted">{p.ads_delivered} of {p.ad_count} delivered</span> : undefined}
              trailing={p.balance != null && p.balance > 0 ? <span className="shrink-0 text-body text-info">{formatRs(p.balance)}</span> : null}
            />
          ))}
        </div>
      )}
    </Card>
  )

  return (
    <>
      <Page
        title={c.name!}
        breadcrumb={[{ label: 'Clients', to: '/clients' }]}
        actions={
          <DropdownMenu
            trigger={<IconButton icon={MoreHorizontal} label="Client actions" />}
            items={[
              { label: 'Edit client', icon: Pencil, onSelect: () => setModal('edit') },
              { label: 'Delete client', icon: Trash2, destructive: true, onSelect: () => setModal('delete') },
            ]}
          />
        }
      />
      {laptop ? (
        <Grid>
          <Main>{list}</Main>
          <Side>
            {contact}
            {notes}
          </Side>
        </Grid>
      ) : (
        <>
          {contact}
          {notes}
          {list}
        </>
      )}

      {modal === 'edit' && <ClientForm client={c} onClose={close} />}
      {modal === 'notes' && <NotesForm client={c} onClose={close} />}
      {modal === 'delete' && (
        <DeleteDialog
          title={`Delete ${c.name}?`}
          consequence={counts && `This also deletes ${plural(counts.projects, 'project')}, ${plural(counts.payments, 'payment')} and ${plural(counts.files.length, 'file')}. It can't be undone.`}
          countFailed={summary.isError}
          loading={remove.isPending}
          onClose={close}
          onConfirm={() => {
            // mutateAsync, not mutate callbacks: this dialog unmounts as soon as the client is gone.
            remove.mutateAsync(id).then(
              () => {
                toast({ kind: 'success', message: 'Client deleted' })
                leaveOverlays(() => navigate('/clients', { replace: true }))
              },
              () => {}, // already shown as a toast
            )
          }}
        />
      )}
    </>
  )
}
