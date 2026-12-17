import { Ban, Pencil } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { InvoicePreview } from '../components/invoices/preview'
import { VoidPill } from '../components/invoices/void-pill'
import { Card } from '../components/layout/card'
import { Grid, Main, Side } from '../components/layout/grid'
import { isBadId, Missing } from '../components/layout/missing'
import { Page } from '../components/layout/page'
import { Button, ConfirmDialog, ExportPanel, InlineError, SkeletonCard, useToast } from '../components/ui'
import { formatDate } from '../lib/format'
import { createInvoiceFile } from '../lib/invoices/create'
import { pkr } from '../lib/invoices/model'
import { useInvoice, useVoidInvoice } from '../lib/queries/invoices'
import { useProject } from '../lib/queries/projects'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useFileExport } from '../lib/useFileExport'
import { useIsLaptop } from '../lib/useMediaQuery'
import { OFFLINE_REASON, useOnline } from '../lib/useOnline'
import { toInvoiceDoc } from './invoice-doc'

export default function InvoiceDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const laptop = useIsLaptop()
  const online = useOnline()
  const toast = useToast()
  const query = useInvoice(id)
  const voidInvoice = useVoidInvoice()
  const [voiding, setVoiding] = useState(false)
  const invoice = query.data?.invoice
  const doc = useMemo(() => (query.data ? toInvoiceDoc(query.data.invoice, query.data.items) : null), [query.data])
  const project = useProject(invoice?.project_id ?? '')
  const { create, ...exporter } = useFileExport(`${invoice?.id}_${invoice?.updated_at}`, "Couldn't create the PDF. Check your connection and try again.")
  useDocumentTitle(invoice?.number ?? 'Invoice')

  if (!invoice || !doc) {
    return (
      <Page title="Invoice" backTo="/invoices">
        {query.isPending ? (
          <SkeletonCard />
        ) : query.isError && !isBadId(query.error) ? (
          <InlineError message="Couldn't load this invoice." onRetry={() => query.refetch()} retrying={query.isFetching} />
        ) : (
          <Missing title="Invoice not found" text="This invoice doesn't exist." to="/invoices" label="Back to invoices" />
        )}
      </Page>
    )
  }

  const isVoid = invoice.status === 'void'
  const summary = (
    <Card title="Details" actions={isVoid && <VoidPill />}>
      <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
        <dt className="text-muted">Status</dt>
        <dd className="m-0">{isVoid ? 'Void' : 'Issued'}</dd>
        <dt className="text-muted">Date</dt>
        <dd className="m-0">{formatDate(invoice.issued_on)}</dd>
        <dt className="text-muted">Bill to</dt>
        <dd className="m-0 min-w-0 break-words">{invoice.bill_to}</dd>
        <dt className="text-muted">Total</dt>
        <dd className="m-0">{pkr(invoice.total)}</dd>
        <dt className="text-muted">Project</dt>
        <dd className="m-0 min-w-0">
          {invoice.project_id ? (
            <Link to={`/projects/${invoice.project_id}`} className="rounded-control text-info">
              {project.data?.title || 'Open project'}
            </Link>
          ) : (
            'None'
          )}
        </dd>
      </dl>
      <ExportPanel {...exporter} label="Create PDF" primary onCreate={() => void create(() => createInvoiceFile(doc))} />
      {!isVoid && (
        <div className="flex flex-wrap gap-2">
          <Button icon={Pencil} onClick={() => navigate(`/invoices/${id}/edit`)}>
            Edit
          </Button>
          <Button variant="ghost" icon={Ban} disabled={!online} title={online ? undefined : OFFLINE_REASON} onClick={() => setVoiding(true)}>
            Void
          </Button>
        </div>
      )}
    </Card>
  )

  return (
    <Page title={invoice.number} backTo="/invoices" breadcrumb={[{ label: 'Invoices', to: '/invoices' }]}>
      {laptop ? (
        <Grid>
          <Main>
            <InvoicePreview invoice={doc} />
          </Main>
          <Side className="sticky top-8">{summary}</Side>
        </Grid>
      ) : (
        <>
          {summary}
          <InvoicePreview invoice={doc} />
        </>
      )}
      <ConfirmDialog
        open={voiding}
        onOpenChange={setVoiding}
        title={`Void invoice ${invoice.number}?`}
        description="It stays in the list, marked void."
        confirmLabel="Void invoice"
        destructive
        loading={voidInvoice.isPending}
        onConfirm={() =>
          voidInvoice.mutate(id, {
            onSuccess: () => {
              setVoiding(false)
              toast({ kind: 'success', message: 'Invoice voided' })
            },
          })
        }
      />
    </Page>
  )
}
