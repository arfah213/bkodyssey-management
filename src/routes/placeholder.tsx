import type { LucideIcon } from 'lucide-react'
import { Page } from '../components/layout/page'
import { EmptyState } from '../components/ui'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** A screen whose features arrive in a later stage. */
export function Placeholder({ title, icon, text, backTo }: { title: string; icon: LucideIcon; text: string; backTo?: string }) {
  useDocumentTitle(title)
  return (
    <Page title={title} backTo={backTo}>
      <div className="lg:pt-16">
        <EmptyState icon={icon} text={text} />
      </div>
    </Page>
  )
}
