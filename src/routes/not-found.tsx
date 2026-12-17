import { Missing } from '../components/layout/missing'
import { Page } from '../components/layout/page'
import { useDocumentTitle } from '../lib/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Not found')
  return (
    <Page title="Not found">
      <Missing title="Nothing here" text="There is nothing at this address." to="/" label="Go to Home" />
    </Page>
  )
}
