import { Link } from 'react-router'
import { useClient } from '../../lib/queries/clients'
import type { Project } from '../../lib/queries/projects'
import { ContactButtons } from '../forms/contact-links'
import { Card } from '../layout/card'
import { Avatar, InlineError, SkeletonRows } from '../ui'

export function ClientCard({ project }: { project: Project }) {
  const client = useClient(project.client_id)
  const c = client.data
  return (
    <Card title="Client">
      {client.isPending ? (
        <SkeletonRows rows={1} />
      ) : !c ? (
        <InlineError message="Couldn't load the client." onRetry={() => client.refetch()} retrying={client.isFetching} />
      ) : (
        <>
          <Link to={`/clients/${c.id}`} className="flex min-h-11 items-center gap-3 rounded-control text-fg no-underline hov:bg-hover prs:bg-pressed">
            <Avatar name={c.name!} />
            <span className="min-w-0">
              <span className="block truncate text-row">{c.name}</span>
              <span className="block truncate text-secondary text-muted">{[c.business_name, c.phone].filter(Boolean).join(' · ')}</span>
            </span>
          </Link>
          <div className="flex flex-wrap gap-2">
            <ContactButtons client={{ name: c.name, phone: c.phone, whatsapp: c.whatsapp }} />
          </div>
        </>
      )}
    </Card>
  )
}
