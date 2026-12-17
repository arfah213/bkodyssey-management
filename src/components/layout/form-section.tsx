import { useId, type ReactNode } from 'react'
import { cn } from '../../lib/cn'

/** A titled group of fields: 20px between fields, 32px between groups. */
export function FormSection({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id} className={cn('flex min-w-0 flex-col gap-5', className)}>
      <h3 id={id} className="m-0 text-section">
        {title}
      </h3>
      {children}
    </div>
  )
}

/** Two short fields side by side from 768px, stacked on phone. */
export const FieldRow = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 md:gap-4">{children}</div>
