import { Plus } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { formatDate } from '../../lib/format'
import { pkr } from '../../lib/invoices/model'
import { useProjectInvoices } from '../../lib/queries/invoices'
import type { Project } from '../../lib/queries/projects'
import { VoidPill } from '../invoices/void-pill'
import { Card } from '../layout/card'
import { InlineEmpty } from '../layout/inline-empty'
import { Button, InlineError, SkeletonRows } from '../ui'

export function InvoicesSection({ project }: { project: Project }) {
  const invoices = useProjectInvoices(project.id)
  const navigate = useNavigate()
  const rows = invoices.data ?? []
  return (
    <Card
      title="Invoices"
      count={rows.length || undefined}
      actions={
        <Button size="sm" variant="ghost" icon={Plus} disabled={!project.is_billable} onClick={() => navigate(`/invoices/new?project=${project.id}`)}>
          Create invoice
        </Button>
      }
    >
      {invoices.isPending ? (
        <SkeletonRows rows={1} />
      ) : invoices.isError ? (
        <InlineError message="Couldn't load invoices." onRetry={() => invoices.refetch()} retrying={invoices.isFetching} />
      ) : rows.length === 0 ? (
        <InlineEmpty text="No invoices yet" />
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((i) => (
            <li key={i.id} className="[&:not(:last-child)]:hair-b">
              <Link to={`/invoices/${i.id}`} className="flex min-h-14 items-center gap-3 rounded-control py-1 text-fg no-underline hov:bg-hover prs:bg-pressed">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-row">{i.number}</span>
                  <span className="block text-secondary text-muted">{formatDate(i.issued_on)}</span>
                </span>
                {i.status === 'void' && <VoidPill />}
                <span className="shrink-0 text-body">{pkr(i.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {/* In words, not only in a tooltip on the greyed button. */}
      {!project.is_billable && <p className="m-0 text-secondary text-muted">Invoices can be made once the deal is accepted.</p>}
    </Card>
  )
}
