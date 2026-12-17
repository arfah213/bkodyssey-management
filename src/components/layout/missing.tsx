import { SearchX } from 'lucide-react'
import { EmptyState, LinkButton } from '../ui'

/** Something that isn't there any more, with a way back. */
export function Missing({ title, text, to, label }: { title: string; text: string; to: string; label: string }) {
  return (
    <div className="lg:pt-16">
      <EmptyState icon={SearchX} title={title} text={text} action={<LinkButton to={to}>{label}</LinkButton>} />
    </div>
  )
}

/** An address with a malformed id is refused by Postgres (22P02): that is "not found" too. */
export const isBadId = (error: unknown) => (error as { code?: string } | null)?.code === '22P02'
