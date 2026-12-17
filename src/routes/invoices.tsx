import { FileText, Plus, SearchX } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { NewMenu } from '../components/forms/new-menu'
import { ReportsSwitch } from '../components/invoices/reports-switch'
import { VoidPill } from '../components/invoices/void-pill'
import { Page } from '../components/layout/page'
import { Button, DataTable, EmptyState, FilterChips, InlineError, ListRow, SearchInput, SkeletonRows } from '../components/ui'
import { formatDate } from '../lib/format'
import { pkr } from '../lib/invoices/model'
import { useInvoices, type InvoiceListRow } from '../lib/queries/invoices'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useIsLaptop } from '../lib/useMediaQuery'

const filters = { issued: 'Issued', void: 'Void', all: 'All' } as const
type Filter = keyof typeof filters

export default function Invoices() {
  useDocumentTitle('Invoices')
  const laptop = useIsLaptop()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const filter: Filter = (params.get('filter') ?? '') in filters ? (params.get('filter') as Filter) : 'all'
  const invoices = useInvoices()

  const setParam = (name: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: true, preventScrollReset: true },
    )

  const all = invoices.data ?? []
  const needle = q.trim().toLowerCase()
  const found = all.filter((i) => !needle || `${i.number} ${i.bill_to} ${i.client_name ?? ''}`.toLowerCase().includes(needle))
  const rows = found.filter((i) => filter === 'all' || i.status === filter)
  const create = () => navigate('/invoices/new')

  return (
    <Page
      title="Invoices"
      actions={
        laptop && (
          <Button variant="primary" size="sm" icon={Plus} onClick={create}>
            New invoice
          </Button>
        )
      }
    >
      <ReportsSwitch value="invoices" />
      {invoices.isPending ? (
        <SkeletonRows rows={5} />
      ) : invoices.isError && !invoices.data ? (
        <InlineError message="Couldn't load invoices." onRetry={() => invoices.refetch()} retrying={invoices.isFetching} />
      ) : all.length === 0 ? (
        <div className="lg:pt-16">
          <EmptyState icon={FileText} title="No invoices yet" text="Make one from a project, or from scratch." action={<Button onClick={create}>New invoice</Button>} />
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <SearchInput aria-label="Search by number, bill to or client" placeholder="Number, bill to or client" value={q} onValueChange={(value) => setParam('q', value)} />
            <FilterChips
              aria-label="Filter invoices"
              value={[filter]}
              onValueChange={(next) => {
                const picked = next.find((v) => v !== filter)
                if (picked) setParam('filter', picked === 'all' ? '' : picked)
              }}
              options={(Object.keys(filters) as Filter[]).map((value) => ({ value, label: filters[value], count: found.filter((i) => value === 'all' || i.status === value).length }))}
            />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={SearchX} text="No invoices match." action={<Button onClick={() => setParams({}, { replace: true })}>Show all</Button>} />
          ) : laptop ? (
            <DataTable<InvoiceListRow>
              label="Invoices"
              rows={rows}
              rowKey={(i) => i.id}
              rowHref={(i) => `/invoices/${i.id}`}
              columns={[
                { key: 'number', header: 'Number', cell: (i) => i.number },
                { key: 'bill', header: 'Bill to', wide: true, cell: (i) => <span className="block truncate">{i.bill_to}</span> },
                { key: 'project', header: 'Project', cell: (i) => i.project_title ?? '–' },
                { key: 'date', header: 'Date', cell: (i) => formatDate(i.issued_on) },
                { key: 'total', header: 'Total', align: 'right', cell: (i) => pkr(i.total) },
                { key: 'status', header: 'Status', cell: (i) => (i.status === 'void' ? <VoidPill /> : 'Issued') },
              ]}
            />
          ) : (
            <div>
              {rows.map((i) => (
                <ListRow
                  key={i.id}
                  to={`/invoices/${i.id}`}
                  title={i.bill_to}
                  secondary={[i.number, i.project_title].filter(Boolean).join(' · ')}
                  badge={
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-secondary text-muted">{formatDate(i.issued_on)}</span>
                      {i.status === 'void' && <VoidPill />}
                    </span>
                  }
                  trailing={<span className="shrink-0 text-body">{pkr(i.total)}</span>}
                />
              ))}
            </div>
          )}
        </>
      )}
      {!laptop && <NewMenu />}
    </Page>
  )
}
