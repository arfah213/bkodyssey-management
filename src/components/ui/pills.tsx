import { ChevronDown } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'
import type { Database } from '../../lib/database.types'
import { paymentStatusLabels, paymentStatusTones, stageLabels, stageTones } from '../../lib/reports/words'
import type { Status } from './list-row'

export type ProjectStage = Database['public']['Enums']['project_stage']
export type PaymentStatus = 'no_price' | 'unpaid' | 'advance_paid' | 'paid'

const withTone = <K extends string>(labels: Record<K, string>, tones: Record<K, Status>) =>
  Object.fromEntries(Object.entries(labels).map(([key, label]) => [key, { label, tone: tones[key as K] }])) as Record<K, { label: string; tone: Status }>

export const stages = withTone<ProjectStage>(stageLabels, stageTones)
export const paymentStatuses = withTone<PaymentStatus>(paymentStatusLabels, paymentStatusTones)

// Status colour as text on its own 10% tint (section 6.1).
const tones: Record<Status, string> = {
  danger: 'text-danger bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))]',
  info: 'text-info bg-[color-mix(in_srgb,var(--info)_10%,var(--surface))]',
  success: 'text-success bg-[color-mix(in_srgb,var(--success)_10%,var(--surface))]',
  neutral: 'text-neutral bg-[color-mix(in_srgb,var(--neutral)_10%,var(--surface))]',
}
const pill = 'inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border-0 px-3 text-secondary font-medium'

type StageProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & { stage: ProjectStage; onClick?: () => void; 'data-force'?: string }

/** Pass onClick to make it the "change stage" control on the project header. */
export function StagePill({ stage, onClick, className, ...props }: StageProps) {
  const { label, tone } = stages[stage]
  if (!onClick) return <span className={cn(pill, tones[tone], className)}>{label}</span>
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Stage: ${label}. Change stage`}
      className={cn(pill, tones[tone], 'relative after:absolute after:-inset-2 hov:brightness-95 prs:scale-[0.97] disabled:opacity-45', className)}
      {...props}
    >
      {label}
      <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
    </button>
  )
}

export function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const { label, tone } = paymentStatuses[status]
  return <span className={cn(pill, tones[tone])}>{label}</span>
}
