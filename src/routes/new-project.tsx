import { useSearchParams } from 'react-router'
import { NewProjectForm } from '../components/forms/project-form'
import { Page } from '../components/layout/page'
import { useClient } from '../lib/queries/clients'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function NewProject() {
  useDocumentTitle('New project')
  const [params] = useSearchParams()
  const clientId = params.get('client') ?? undefined
  const client = useClient(clientId)
  return (
    <Page
      title="New project"
      backTo={clientId ? `/clients/${clientId}` : '/clients'}
      breadcrumb={[{ label: 'Clients', to: '/clients' }, ...(client.data ? [{ label: client.data.name!, to: `/clients/${clientId}` }] : [])]}
    >
      <NewProjectForm key={clientId ?? 'new'} clientId={clientId} />
    </Page>
  )
}
