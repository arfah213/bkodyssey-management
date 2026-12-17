// /invoices/new and /invoices/:id/edit
import { useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { InvoiceEditor } from '../components/invoices/editor'
import { isBadId, Missing } from '../components/layout/missing'
import { Page } from '../components/layout/page'
import { InlineError, SkeletonCard } from '../components/ui'
import { blankInvoice } from '../lib/invoices/from-project'
import { useInvoice, type Invoice } from '../lib/queries/invoices'
import { useSettings } from '../lib/queries/settings'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import { useTheme } from '../theme/theme'
import { toInvoiceDoc } from './invoice-doc'

export default function InvoiceForm() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const today = useToday()
  const { preference } = useTheme()
  const settings = useSettings(preference)
  const existing = useInvoice(id)
  const title = id ? 'Edit invoice' : 'New invoice'
  useDocumentTitle(title)
  // The values the form starts from are fixed once, so a refetch never overwrites typing.
  const [start, setStart] = useState<{ key: string; initial: ReturnType<typeof toInvoiceDoc>; invoice?: Invoice } | null>(null)

  const key = id ?? 'new'
  if (start?.key !== key && settings.data) {
    if (!id) setStart({ key, initial: blankInvoice(settings.data, today) })
    else if (existing.data) setStart({ key, initial: toInvoiceDoc(existing.data.invoice, existing.data.items), invoice: existing.data.invoice })
  }

  const back = id ? `/invoices/${id}` : '/invoices'
  const failed = settings.isError && !settings.data ? settings : existing.isError && !existing.data && !isBadId(existing.error) ? existing : null

  return (
    <Page title={title} backTo={back} breadcrumb={[{ label: 'Invoices', to: '/invoices' }]}>
      {failed ? (
        <InlineError message="Couldn't load the invoice form." onRetry={() => failed.refetch()} retrying={failed.isFetching} />
      ) : id && (existing.data === null || isBadId(existing.error)) ? (
        <Missing title="Invoice not found" text="This invoice doesn't exist." to="/invoices" label="Back to invoices" />
      ) : start?.invoice?.status === 'void' ? (
        <Missing title="This invoice is void" text="A void invoice can't be changed." to={back} label="Back to the invoice" />
      ) : start?.key === key && settings.data ? (
        <InvoiceEditor key={key} initial={start.initial} settings={settings.data} editing={start.invoice} startProject={params.get('project') ?? undefined} />
      ) : (
        <SkeletonCard />
      )}
    </Page>
  )
}
