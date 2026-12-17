import type { Database } from './database.types'

export type ProjectStage = Database['public']['Enums']['project_stage']

type StageInput = {
  stage: ProjectStage
  deal_locked_on: string | null
  delivered_on: string | null
  ad_count: number | null
  ads_delivered: number
}

export type StageChange = {
  patch: { stage: ProjectStage; deal_locked_on?: string; delivered_on?: string }
  /** What to restore if the change is undone. */
  undo: { stage: ProjectStage; deal_locked_on?: null; delivered_on?: null }
  filledDealLocked: boolean
  askAllDelivered: boolean
  askReason: boolean
}

/** The side effects of picking a stage. Any stage can follow any other. */
export function stageChange(project: StageInput, stage: ProjectStage, today: string): StageChange {
  const fillLocked = stage === 'accepted' && !project.deal_locked_on
  const fillDelivered = stage === 'delivered' && !project.delivered_on
  return {
    patch: { stage, ...(fillLocked && { deal_locked_on: today }), ...(fillDelivered && { delivered_on: today }) },
    undo: { stage: project.stage, ...(fillLocked && { deal_locked_on: null }), ...(fillDelivered && { delivered_on: null }) },
    filledDealLocked: fillLocked,
    askAllDelivered: stage === 'delivered' && project.ad_count != null && project.ads_delivered < project.ad_count,
    askReason: stage === 'refused',
  }
}

export type PackageValues = { ad_count: number | null; price: number | null }
export type FilledValues = { ad_count: number | null; total_price: number | null }

/** The form values after picking a package. A blank on the package leaves the field alone. */
export const packageFill = (pkg: PackageValues, current: FilledValues): FilledValues => ({
  ad_count: pkg.ad_count ?? current.ad_count,
  total_price: pkg.price ?? current.total_price,
})

/** True when picking `pkg` would replace something the person typed themselves. */
export function overwritesEdits(current: FilledValues, lastFill: FilledValues | null, pkg: PackageValues): boolean {
  const next = packageFill(pkg, current)
  return (['ad_count', 'total_price'] as const).some(
    (key) => current[key] != null && current[key] !== next[key] && current[key] !== (lastFill?.[key] ?? null),
  )
}

type Orderable = { is_active: boolean | null; delivery_due_on: string | null; updated_at: string | null }

/** Active projects first by due date (undated last), then the rest by last update. */
export const sortProjects = <T extends Orderable>(projects: T[]): T[] =>
  [...projects].sort((a, b) => {
    if (a.is_active !== b.is_active) return a.is_active ? -1 : 1
    if (a.is_active) {
      const due = (a.delivery_due_on ?? '9999-99-99').localeCompare(b.delivery_due_on ?? '9999-99-99')
      if (due) return due
    }
    return (b.updated_at ?? '').localeCompare(a.updated_at ?? '')
  })

/** "Project #n" counts a client's projects in the order they were created. */
export function projectTitle(project: { id: string | null; title: string | null }, siblings: Array<{ id: string | null; created_at: string | null }>): string {
  if (project.title) return project.title
  const ordered = [...siblings].sort((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const index = ordered.findIndex((s) => s.id === project.id)
  return index < 0 ? 'Project' : `Project #${index + 1}`
}
